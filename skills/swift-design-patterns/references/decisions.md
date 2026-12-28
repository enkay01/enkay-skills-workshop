# Swift architecture decisions

The decision layer behind the skill: when to keep code plain, when a pattern earns its place, how to choose an architecture, and how to wire dependencies.

## 1. When not to abstract

Add a pattern only when one of these is true:

- Code has repeated three times and the copies must change together.
- Logic needs a deterministic test that cannot be written through the real dependency (time, notifications, network, CloudKit, UUIDs).
- A second consumer needs the same data or action (app view, Share Extension, App Intents, widget, tests).
- An external system must be replaceable or faked (payment, sync engine, SDK).
- A flow or entity has named states with legal transitions, or user actions need undo, retry or history.

If none is true, write the plain SwiftUI feature and stop. Do not add a ViewModel, repository, protocol, or router for symmetry, test coverage of trivial code, or future flexibility.

Common over-abstractions in SwiftUI:

- A generic `Repository<T>` wrapping `ModelContext`, which SwiftData already is.
- A ViewModel that only forwards `@Query` results to a view.
- A Router protocol with one concrete class, where `NavigationStack` and `NavigationLink` are enough.
- A DependencyContainer singleton, where initialiser injection and `.environment` work.
- A custom event bus over NotificationCenter or Combine, where Observation or direct calls are enough.

## 2. The Rule of Three for SwiftUI

1. **First time:** plain feature. A `View`, `@State` for transient state, `@Query` for stored data, `@Environment` for shared services and the model context. Pass dependencies through the initialiser with production defaults.
2. **Second time:** tolerate the small duplication or branching. Do not extract an abstraction until the second copy is actually changing.
3. **Third time or a named pressure:** extract the smallest pattern from the matrix, in the existing code style.

Match the architecture already in the file or module. Do not rewrite a working module into a different architecture for a small feature.

## 3. Architecture triggers

| Trigger | Smallest sufficient change | Do not reach for |
| :--- | :--- | :--- |
| Screen reads and edits SwiftData directly | None: Model-View | ViewModel copying `@Query` results |
| Draft editing with cancel/save, validation, formatting | One `@Observable` screen model owned with `@State` | A repository layer or MVVM for every screen |
| Same data access needed by an extension, intent or widget | `@MainActor` repository protocol owned by the shared package, SwiftData implementation | Exposing `ModelContext` across targets |
| Deep links, notification taps, intents must open screens | `Route` enum, `@Observable` router, `NavigationStack(path:)` | Coordinator per screen, a router per view |
| Multi-step flow with illegal state combinations | `enum` state machine with a transition function | Scattered booleans, a class per state |
| Several screens share an event/effect pipeline | Local reducer or MVI-style state per feature | Adopting TCA unless the app already uses it |
| Large team mandates VIPER, Clean Architecture, TCA | Follow the existing house style | Mixing two architectures in one module |

## 4. Dependency injection

Apple's default: build the dependency graph at the `App` and `Scene` level and pass values down. Views do not create their own copies of shared state.

### Shapes, simplest first

1. **Initialiser parameter with a production default.**
   ```swift
   struct ReminderView: View {
       let schedule: (Date) async throws -> Void = { date in
           try await UNUserNotificationCenter.current().add(ReminderRequest(date: date))
       }
   }
   ```
   Use for a single function, a clock, or a service a view or model needs. Simple to fake in tests and previews.

2. **Protocol owned by the consumer, injected through the initialiser.**
   ```swift
   @MainActor
   protocol NotificationScheduling: Sendable {
       func requestAuthorization() async throws -> Bool
       func schedule(id: String, at date: Date, title: String, body: String) async throws
       func cancel(ids: [String])
   }

   @MainActor
   final class NotificationScheduler: NotificationScheduling {
       func requestAuthorization() async throws -> Bool {
           try await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
       }
       // ...
   }
   ```
   Use when the seam needs several methods or must be shared across targets. The protocol belongs in the consuming module, not in an umbrella core module.

3. **Shared observable service in the environment.**
   ```swift
   @MainActor
   @Observable
   final class AppModel {
       let store: DataStore
       var pendingImports = 0
       init(store: DataStore) { self.store = store }
   }

   @main
   struct MyApp: App {
       @State private var model = AppModel(store: LiveDataStore())
       var body: some Scene {
           WindowGroup {
               RootView()
                   .environment(model)
           }
       }
   }

   struct RootView: View {
       @Environment(AppModel.self) private var model
       var body: some View { Text("\(model.pendingImports) pending") }
   }
   ```
   Use for app-wide state, router, or services that several screens read. The owner creates it once with `@State`, and nobody else creates a copy.

### Tests and previews

- Use hand-written fakes over mock frameworks. A fake stores recorded calls and returns scripted results.
- SwiftData tests use `ModelConfiguration(isStoredInMemoryOnly: true)` and a throwaway `ModelContainer`.
- Inject clocks, UUID generation and dates rather than calling `.now` or `UUID()` deep in logic.
- Add `swift-dependencies` only when app-wide overrides become necessary; otherwise prefer initialiser injection.

### Red flags

- A singleton reached from inside a model or view (`NotificationService.shared`).
- A view creating a service or `ModelContainer` of its own.
- A service locator dictionary passed around instead of explicit dependencies.
- Protocol with one implementation and no test, preview or replacement need.

## 5. Migration rules

- Move `ObservableObject` to `@Observable` screen by screen; do not mix both wrappers in one feature.
- Move `NavigationView` to `NavigationStack` or `NavigationSplitView` with typed destinations.
- Replace GCD and completion handlers with structured concurrency as code is touched, not in a sweep.
- Introduce a repository only when you add the second consumer, and keep `@Query` in views where it already works.
- Do not split a module into packages before the dependency rules are clear; start with an app target and the domain/data modules you can name.

## Review checklist

- [ ] No abstraction without a listed trigger.
- [ ] Shared state has one owner and is passed with `.environment` or initialiser.
- [ ] Dependencies are protocols or closures with production defaults, and fakes exist where tested.
- [ ] Views do not instantiate services, containers, or loggers directly.
- [ ] Architecture matches the existing module; no pattern added for a single small feature.
