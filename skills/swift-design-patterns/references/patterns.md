# Pattern notes in modern Swift

Each pattern: what it solves, green flags, red flags, the modern Swift shape, and a short sketch. Load this when choosing between patterns; see [decisions.md](./decisions.md) for when not to abstract.

## 1. Adapter

Wraps a system framework behind a small domain interface so types like `UNUserNotificationCenter`, `ModelContext`, `NSExtensionItem` or SDK types do not leak into domain or view code.

- **Green:** wrapping a framework you cannot change; mapping framework types to value types; making a dependency testable.
- **Red:** wrapping something the view uses natively (for example `@Query`); an adapter that only renames one call; a protocol with one implementation and no seam need.
- **Swift shape:** small `Sendable` struct conforming to a consumer-owned protocol. `@MainActor` for UI-facing adapters, `actor` for shared background state.

```swift
struct LocalNotificationAdapter: NotificationScheduling {
    func schedule(id: String, at date: Date, title: String, body: String) async throws {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        let components = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: date)
        try await UNUserNotificationCenter.current().add(
            UNNotificationRequest(
                identifier: id,
                content: content,
                trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
            )
        )
    }
}
```

## 2. Facade

One simple entry point over several related subsystem calls.

- **Green:** permission + scheduling + cancellation behind one notification service; store setup + migration + sync status behind one store; intents and views call the same few operations.
- **Red:** one god object mixing unrelated subsystems; callers need fine-grained control; a facade that only forwards a single call.
- **Swift shape:** `@MainActor final class` or `actor` per subsystem, injected, taking and returning domain values.

```swift
@MainActor
final class ReminderService: NotificationScheduling {
    private let center = UNUserNotificationCenter.current()
    private let clock: () -> Date

    init(clock: @escaping () -> Date = { .now }) { self.clock = clock }

    func scheduleDaily(id: String, at time: DateComponents, title: String, body: String) async throws {
        try await center.add(UNNotificationRequest(
            identifier: id,
            content: {
                let content = UNMutableNotificationContent()
                content.title = title
                content.body = body
                return content
            }(),
            trigger: UNCalendarNotificationTrigger(dateMatching: time, repeats: true)
        ))
    }

    func cancel(ids: [String]) { center.removePendingNotificationRequests(withIdentifiers: ids) }
}
```

## 3. Strategy

Interchangeable rules or algorithms chosen at runtime.

- **Green:** sort orders, recurrence rules, snooze presets, conflict policies, selected from settings or data; each rule has its own tests.
- **Red:** one stable rule; a two-branch `if` that will not grow; class hierarchies for what a closure does.
- **Swift shape:** struct wrapping a `@Sendable` closure, or a small `Sendable` protocol. Presets are static properties.

```swift
struct SortOption: Sendable {
    let title: String
    let sort: @Sendable ([Item], [Item]) -> [Item]

    static let newest = SortOption(title: "Newest") { $0.sorted { $1.createdAt < $0.createdAt } }
    static let alphabetical = SortOption(title: "A to Z") { $0.sorted { $1.title < $0.title } }
    static let all: [SortOption] = [.newest, .alphabetical]
}
```

## 4. State machine

A flow or entity with named states and legal transitions.

- **Green:** onboarding, task lifecycle, import or sync progress, any flow where combinations of booleans create impossible states.
- **Red:** two independent flags; a chart library for one enum; a class per state.
- **Swift shape:** `Sendable` enum with associated values and one pure transition function; wrap in `@MainActor @Observable` at the UI edge.

```swift
enum ImportState: Equatable, Sendable {
    case idle
    case reading(file: URL)
    case preview(counts: ImportCounts)
    case importing(progress: Double)
    case finished(ImportSummary)
    case failed(String)
}

enum ImportEvent: Sendable {
    case picked(URL)
    case parsed(ImportCounts)
    case progress(Double)
    case done(ImportSummary)
    case failed(String)
    case reset
}

func reduce(_ state: ImportState, event: ImportEvent) -> ImportState {
    switch (state, event) {
    case (.idle, .picked(let url)): return .reading(file: url)
    case (.reading, .parsed(let counts)): return .preview(counts: counts)
    case (.preview, .progress(let value)), (.importing, .progress(let value)): return .importing(progress: value)
    case (.importing, .done(let summary)): return .finished(summary)
    case (_, .failed(let message)): return .failed(message)
    case (_, .reset): return .idle
    default: return state
    }
}
```

## 5. Observer: Observation, AsyncSequence, Combine

- **Green:** Observation for UI state from models; `AsyncStream` or `AsyncSequence` for streams of values, progress or results; Combine only for existing pipelines or publisher-shaped APIs; `NotificationCenter.notifications(named:object:)` for existing system notifications consumed async.
- **Red:** new UI state built with Combine subjects or `ObservableObject`; NotificationCenter as a global event bus; manual refresh plumbing where Observation tracks the data; crossing process boundaries with in-memory observers.
- **Swift shape:** `@Observable` for model state; bounded `AsyncStream` with cleanup in `onTermination`; actors for isolated observer state.

```swift
actor SyncProgress {
    private var continuations: [UUID: AsyncStream<Double>.Continuation] = [:]

    func updates() -> AsyncStream<Double> {
        let id = UUID()
        return AsyncStream { continuation in
            continuations[id] = continuation
            continuation.onTermination = { [weak self] _ in
                Task { await self?.remove(id) }
            }
        }
    }

    func report(_ value: Double) { for (_, c) in continuations { c.yield(value) } }
    private func remove(_ id: UUID) { continuations[id] = nil }
}
```

## 6. Command and Undo

- **Green:** undo and redo are product requirements; actions need queueing, retry or history; an audit trail is required.
- **Red:** turning every button into a command; a custom undo stack duplicating `UndoManager`; commands mutating views directly.
- **Swift shape:** `UndoManager` from the SwiftUI environment with SwiftData's `isUndoEnabled` for database undo; `Sendable` command values holding identifiers when queued.

```swift
struct CompleteQuest: Sendable {
    let questID: PersistentIdentifier
}

func perform(_ command: CompleteQuest, in context: ModelContext, undo: UndoManager) {
    guard let quest = context.model(for: command.questID) as? Quest else { return }
    let previous = quest.isDone
    quest.isDone = true
    undo.registerUndo(withTarget: context) { context in
        if let quest = context.model(for: command.questID) as? Quest { quest.isDone = previous }
    }
}
```

## 7. Builder

- **Green:** import payloads, notification content, deep links, drafts with many optional parts and cross-field validation rules.
- **Red:** a struct with a few fields and clear defaults; a builder that forwards to a memberwise initialiser; builders for SwiftUI views (modifiers already chain).
- **Swift shape:** value-type builder returning `Self` copies with a throwing `build()`; static presets on the built type; a plain struct with a validating initialiser when that is enough.

```swift
struct ReminderDraft: Equatable, Sendable {
    var title = ""
    var body = ""
    var hour = 9
    var minute = 0
    var weekdays: Set<Int> = []

    func build() throws -> ReminderDraft {
        guard !title.trimmingCharacters(in: .whitespaces).isEmpty else { throw DraftError.missingTitle }
        guard (0...23).contains(hour), (0...59).contains(minute) else { throw DraftError.invalidTime }
        return self
    }
}

enum DraftError: Error { case missingTitle, invalidTime }
```

## 8. Factory

- **Green:** concrete type depends on runtime configuration or serialised data; selecting a store, adapter or notification strategy.
- **Red:** a type known statically at compile time; a factory that only calls one initialiser; a singleton registry.
- **Swift shape:** static method or small enum switch returning a protocol existential or concrete type.

```swift
enum StorageMode { case local, cloud }

func makeStore(mode: StorageMode) -> any DataStore {
    switch mode {
    case .local: return LocalDataStore()
    case .cloud: return CloudDataStore()
    }
}
```

## 9. Repository

- **Green:** the same data access runs in the app, a Share Extension, App Intents, a widget and tests; a view model needs a fake store; queries are complex and shared.
- **Red:** plain CRUD inside one SwiftUI view where `@Query` is enough; a generic `Repository<T>` mirroring `ModelContext`; exposing `ModelContext` or `@Model` types across targets.
- **Swift shape:** a `@MainActor` protocol owned by the shared package with use-case methods returning `Sendable` value types or `PersistentIdentifier`s; a SwiftData implementation holding a `ModelContext`; a `ModelActor` for background callers; in-memory or fake implementations for tests. See [data.md](./data.md).

```swift
struct QuestSummary: Identifiable, Hashable, Sendable {
    let id: UUID
    let title: String
    let dueToday: Bool
}

@MainActor
protocol QuestReading {
    func questsForToday() throws -> [QuestSummary]
    func markDone(_ id: UUID, at date: Date) throws
}
```

## 10. Coordinator / Router

- **Green:** App Intents, notification taps, deep links and Shortcuts must open specific screens; a flow spans screens with conditions; SwiftUI is hosted in UIKit or AppKit navigation.
- **Red:** one `NavigationStack` with local `NavigationLink`s and no external entry points; one coordinator per screen; navigation closures threaded through many layers.
- **Swift shape:** `Hashable` `Route` enum plus `@Observable` router holding `path: [Route]`, injected through the environment, one `open(_:)` / `handle(url:)`. See [state-navigation.md](./state-navigation.md).

```swift
@MainActor
@Observable
final class AppRouter {
    var path: [Route] = []
    func open(_ route: Route) { path.append(route) }
    func popToRoot() { path.removeAll() }
}
```

## 11. MVVM (screen model)

- **Green:** validation, formatting or async actions on a screen deserve unit tests; the screen also drives UIKit or AppKit; the view is hard to keep thin.
- **Red:** a plain `@Query` list or detail screen; the view model copies stored model data; view models calling other view models; importing SwiftUI in the view model.
- **Swift shape:** `@MainActor @Observable final class` with private dependencies, `private(set)` state and action methods, owned with `@State` or passed from the parent, bound through `@Bindable`.

```swift
@MainActor
@Observable
final class DraftQuestModel {
    private let save: (QuestDraft) throws -> Void
    var title = ""
    var doneLine = ""
    private(set) var error: String?

    init(save: @escaping (QuestDraft) throws -> Void = { _ in }) { self.save = save }
    var canSave: Bool { !title.trimmingCharacters(in: .whitespaces).isEmpty }

    func submit() {
        guard canSave else { return }
        do { try save(QuestDraft(title: title, doneLine: doneLine)) }
        catch { self.error = String(describing: error) }
    }
}
```

## Choosing between the near-identical patterns

| Need | Use | Not |
| :--- | :--- | :--- |
| Swap one function | Closure with default | Protocol with one method |
| Swap a small subsystem | Protocol + struct adapter | Class hierarchy |
| Hide several subsystem calls | Facade/actor per subsystem | Repository |
| Shared data access across targets | Repository protocol + SwiftData implementation | Exposing `ModelContext` |
| Per-screen testable logic | `@Observable` screen model | MVVM for every view |
| Programmatic or external navigation | `Route` enum + router | Coordinator per screen |
| Flow with named states | Enum state machine | Many booleans |

## Review checklist

- [ ] Pattern chosen matches a listed problem; simpler alternatives were ruled out.
- [ ] Types are value types or `final class`, `Sendable` at isolation boundaries.
- [ ] Protocols are owned by the consumer and have a fake only where tests or previews need one.
- [ ] No pattern duplicates what the platform already provides (`@Query`, `ModelContext`, `UndoManager`, `NavigationStack`).
