---
name: swift-design-patterns
description: Evaluate, plan, and review Swift/iOS architecture and design patterns for modern SwiftUI apps (Model-View with Observation, dependency injection, adapters, repositories, state machines, routing, SwiftData with CloudKit private sync, App Intents, extensions, local notifications, Swift 6 concurrency, Swift Testing). Use when designing architecture, choosing or rejecting a pattern, wiring SwiftUI state or navigation, adding persistence or sync, or refactoring a Swift file.
---

# Swift and iOS design patterns

A decision framework for modern SwiftUI apps (Swift 6, iOS 18 and later, with iOS 27 notes). Apple's documentation, sample code and Human Interface Guidelines come first. Patterns in this skill are named recommendations for when the platform defaults are not enough.

## Core heuristic: the Rule of Three for SwiftUI

```
1. Write the plain feature first
   ├── A View, @State for transient state, @Query for stored data, @Environment for shared services.
   └── Dependencies passed through initialisers, with production defaults.

2. Tolerate the small duplication the second time
   ├── Do not create a ViewModel, repository, or router "for symmetry".
   └── Keep code match the architecture already in the file or module.

3. Refactor into a pattern on the third occurrence or a named pressure
   ├── Testability: logic needs a deterministic fake of time, storage, or a system framework.
   ├── Reuse: the same data access or workflow is needed by a view, an intent, an extension, and tests.
   ├── Replacement: an external system (notifications, network, sync) must be swappable.
   └── Complexity: named states, undo, deep links, or several steps in a flow.
```

Apple first: when Apple docs, WWDC guidance, the HIG or Swift.org API Design Guidelines conflict with a community pattern (MVVM-by-default, VIPER, Clean Architecture, TCA, Coordinator-per-screen), follow Apple and do not add the layer.

## Master decision matrix

| Problem | Pattern or idiom | Use when | Avoid when | Swift adaptation | Reference |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Views read and edit app data | **Model-View with Observation** (default) | Most features: local or SwiftData-backed screens, direct model reads and edits | Per-screen derived state or validation is growing inside `body`; logic must be shared with UIKit/AppKit | `@Observable` or `@Model` model, `@Query` for reads, `@Environment(\.modelContext)` for writes, `@State` to own, `@Environment(Type.self)` to share, `@Bindable` for bindings | [state-navigation.md](./references/state-navigation.md) |
| Logic needs deterministic tests or swapped system dependencies | **Dependency injection** | Any boundary to time, storage, notifications, network, CloudKit, App Intents | Wiring value types with one implementation and no fake or preview need; a global service locator | Initialiser injection with protocols or closures; production defaults; `.environment` for app-wide `@Observable` services | [decisions.md](./references/decisions.md) |
| Framework types leak into domain code | **Adapter** | Wrapping `UNUserNotificationCenter`, SwiftData, CloudKit, App Intents payloads, `NSExtensionItem`, SDKs | The view already uses the framework directly, as with `@Query`; you own both sides and can rename | Small `Sendable` struct conforming to a domain protocol; maps framework types to value types; `@MainActor` adapter for UI, `actor` for background | [patterns.md](./references/patterns.md) |
| Same data access needed by views, extensions, intents, tests | **Repository** | Queries or mutations run in the app, Share Extension, App Intents, widgets, tests; a view model needs a fake store | Plain CRUD in one SwiftUI view where `@Query` is enough; a generic `Repository<T>` mirroring `ModelContext` | `@MainActor` protocol of use cases; SwiftData implementation holding a `ModelContext`; `ModelActor` plus `Sendable` values for background work | [data.md](./references/data.md) |
| One simple entry point over several subsystem calls | **Facade** | Notification permission, scheduling and cancellation; store setup and sync status; intents and views share operations | Callers need fine-grained control; the facade mixes unrelated subsystems into a god object | One `@MainActor final class` or `actor` per subsystem, injected; takes and returns domain values | [system-integration.md](./references/system-integration.md) |
| Flow has named states and legal transitions | **State machine** | Onboarding, task lifecycle, import or sync progress, flows where flags create impossible states | Two independent booleans; a chart library for one enum; a class per state | `Sendable` enum with associated values plus one transition function; wrap in `@MainActor @Observable` at the UI edge | [patterns.md](./references/patterns.md) |
| Parts of the app react to changes or streams | **Observation, AsyncSequence, Combine** | UI state from models; shared status; event streams from imports, background work, notifications | New UI state modelled with Combine subjects or `ObservableObject`; NotificationCenter as a global event bus | `@Observable`; `AsyncStream` with `for await`; Combine only at publisher edges; NotificationCenter for existing system notifications | [concurrency.md](./references/concurrency.md) |
| External entry points open screens; multi-step flows | **Coordinator / Router** | App Intents, notification taps, deep links, Shortcuts open specific screens; a flow spans screens with conditions | One `NavigationStack` with local `NavigationLink`s and no external entry; a coordinator per screen | `Hashable` `Route` enum plus `@Observable AppRouter` holding `path: [Route]`; one `open(_:)` / `handle(url:)` | [state-navigation.md](./references/state-navigation.md) |
| One screen needs derived, testable presentation logic | **MVVM** | Validation, formatting or async actions on a screen deserve unit tests; the screen also drives UIKit/AppKit; the view is hard to keep thin | A plain `@Query` list or detail screen; the view model copies stored model data; view models calling view models | `@MainActor @Observable final class` with private dependencies, `private(set)` state, action methods; no SwiftUI import in the view model | [state-navigation.md](./references/state-navigation.md) |
| Algorithm varies at runtime | **Strategy** | Several sort orders, recurrence rules, snooze presets or conflict policies chosen from settings or data | One stable rule; a two-branch `if` that will not grow | Struct wrapping a `@Sendable` closure or small `Sendable` protocol; presets as static properties | [patterns.md](./references/patterns.md) |
| User actions must be reversible or queued | **Command / Undo** | Undo and redo are product requirements; actions need retry, queueing, or history | Every button becomes a command; duplicate custom undo over `UndoManager` | `UndoManager` from the SwiftUI environment plus SwiftData `isUndoEnabled`; `Sendable` command values holding identifiers | [patterns.md](./references/patterns.md) |
| Complex value needs staged construction and validation | **Builder** | Import payloads, notification content, deep links with many optional parts and cross-field rules | A struct with a few fields and clear defaults; builders for SwiftUI views, which chain modifiers | Value-type builder returning `Self` copies with a throwing `build()`; plain struct with defaults when enough | [patterns.md](./references/patterns.md) |
| Concrete type depends on runtime configuration | **Factory** | Selecting a store, adapter or notification strategy from configuration or data | Type known statically; a factory that only calls one initialiser | Static method or small enum switch returning a protocol existential; no singleton registry | [patterns.md](./references/patterns.md) |
| Persisted app data and sync | **SwiftData with CloudKit private database** (default) | Offline-first local store synced across a person's devices | Public or shared data across iCloud users; non-CloudKit schema needs | `@Model` with defaults and optional relationships, no `.unique`; `.private("iCloud.com...") `; `@Query` and main context; `@ModelActor` off the main actor | [data.md](./references/data.md) |
| Concurrent work and shared mutable state | **Structured concurrency and actors** | Async work, background parsing, shared non-UI state | Detached tasks as a default; GCD callbacks; main-actor classes holding unrelated subsystem state | `.task` / `.task(id:)` for view-bound work, `Task {}` for user actions, `async let` and task groups, dedicated `actor`s, `@concurrent` for CPU work | [concurrency.md](./references/concurrency.md) |
| Code crosses the app boundary into system surfaces | **App Intents, extensions, notifications** | Siri, Shortcuts, Spotlight, Share Sheet, local notifications | Performing this work in the view layer; duplicating data logic in an extension target | Intents and extensions call the same shared package or repository; extensions never depend on the app target; shared store through App Groups | [system-integration.md](./references/system-integration.md) |
| Tests for logic, storage, and UI flows | **Swift Testing with in-memory stores** | New unit, integration and UI tests | XCTest for new unit tests; real CloudKit account in unit tests | `@Test`, `#expect`, `#require`, parameterised tests; `ModelConfiguration(isStoredInMemoryOnly: true)`; hand-written fakes; XCTest for UI automation | [testing.md](./references/testing.md) |

## Architecture selection

Start with **Model-View with Observation**. Escalate only on a trigger, and never switch architecture for a single small feature.

| Shape | Choose when | Typical cost |
| :--- | :--- | :--- |
| Model-View + Observation | Default for most screens | None beyond platform APIs |
| + Screen model (MVVM-lite) | Draft editing session, derived presentation logic, validation or async actions worth testing | One `@Observable` class per complex screen |
| + Router | Deep links, intents, notification taps or multi-step flows need programmatic navigation | One route enum and router object |
| + Repository | A second consumer (extension, intent, widget, tests) needs the same data access | One protocol plus SwiftData implementation |
| + State machine enum | A flow or entity has named states and illegal combinations | One enum and transition function |
| MVI / UDF reducer | A complex feature with many interacting events and explicit state transitions | More ceremony per feature |
| TCA | Already adopted by the codebase, or explicitly accepted for a large effects-heavy app | High; do not introduce alongside SwiftData as a second source of truth |
| VIPER, Clean Architecture with mappers everywhere, Coordinator-per-screen | Large teams or existing codebases that already mandate them | High; not a default for a small app |

## Agent workflows

1. **Plan a feature before writing code.** Name the data source and owner, pick the default shape (Model-View), check the Rule of Three and triggers, list the dependency seams, then choose the pattern only if a trigger exists.
2. **Audit or refactor Swift code.** Scan for the red flags in [anti-patterns.md](./references/anti-patterns.md), check outdated APIs (ObservableObject, NavigationView, GCD, callback networking), and apply the smallest fix. Do not rewrite working code into a new architecture without a named trigger.
3. **Add a platform feature** (SwiftData/CloudKit, App Intents, Share Extension, notifications, deep links). Check deployment target first, keep models and actions in a shared package or model layer, wrap the system framework in a narrow adapter, and test with a fake.
4. **Review a pull request.** Check state ownership, one source of truth, dependency direction, actor isolation, error handling, and test coverage against the checklist in [testing.md](./references/testing.md).

## Guardrails

- Check the deployment target and Swift language mode before recommending APIs (Swift 6, iOS 18, 26, 27 features differ). Gate newer APIs with `#available` or raise the target, and state which.
- Do not add a third-party framework or a new architecture without explicit acceptance.
- Do not invent API names. If unsure of an Apple API, check the documentation, or say it is unverified.
- Verify every target's deployment floor: extensions, widgets and test targets can differ from the app.
- Load only the reference file the task needs.

## Reference documentation

- [decisions.md](./references/decisions.md): Rule of Three, when not to abstract, architecture triggers, dependency injection, migration rules.
- [patterns.md](./references/patterns.md): adapter, facade, strategy, state machine, observer, command/undo, builder, factory, repository, coordinator, MVVM, with green flags, red flags and Swift shapes.
- [state-navigation.md](./references/state-navigation.md): `@State`, `@Binding`, `@Observable`, `@Environment`, `@Bindable`, `@Entry`, ownership rules, `NavigationStack` typed routes, routers, deep links.
- [concurrency.md](./references/concurrency.md): Swift 6 defaults, task lifetimes, actors, MainActor, `@concurrent`, AsyncSequence, debouncing, concurrency testing.
- [data.md](./references/data.md): SwiftData, CloudKit private sync constraints, `@Query` vs repository, offline writes, conflicts and tombstones, migrations, files and Keychain, networking.
- [system-integration.md](./references/system-integration.md): App Intents, Share Extension, local notifications, App Groups, cross-target ownership, adapters and facades.
- [testing.md](./references/testing.md): Swift Testing, fakes, in-memory SwiftData, UI tests, modularity with local packages, project settings, accessibility, localisation, privacy and delivery checks.
- [anti-patterns.md](./references/anti-patterns.md): smells, rationalisation buster, outdated advice and its replacement, review checklist.
