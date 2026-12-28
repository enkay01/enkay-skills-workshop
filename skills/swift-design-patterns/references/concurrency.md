# Concurrency and state

Modern Swift concurrency: structured tasks, actors, MainActor isolation, and event streams. Baseline: Swift 6 language mode, Swift 6.4 toolchain with Xcode 27, iOS 18+ unless marked.

## 1. Defaults

1. Build in Swift 6 language mode with data-race safety. For app and UI modules, enable Approachable Concurrency options: default Main Actor isolation and `@concurrent` offloading. Keep shared libraries nonisolated by default.
2. Treat SwiftUI as a synchronous, state-driven UI layer. Views read state and send events; async work lives in models or services and updates state on the main actor.
3. Use `@Observable` for model state, SwiftData as the single source of truth for persisted data, and Swift concurrency for async work.
4. Do not silence isolation errors with `@unchecked Sendable`. Fix the isolation or pass a value type.
5. Add Combine or TCA only for a concrete integration or complexity reason.

## 2. Choosing a concurrency mechanism

| Need | Use | Avoid |
| :--- | :--- | :--- |
| Work tied to a view's lifetime | `.task` in the view | `Task {}` from `onAppear` or `body` |
| Work that restarts when an input changes (query, selected record) | `.task(id:)` | Manual cancellation flags |
| User-triggered work after a button tap | Set loading state synchronously, then `Task {}` from the action | `async` button actions, or setting UI state after the first await |
| Fixed set of independent calls | `async let` | Sequential `await` for independent slow calls |
| Dynamic number of calls, or consume as they finish | `withTaskGroup` / `withThrowingTaskGroup` | Unbounded child tasks for huge inputs; add a batch limit |
| Strictly ordered steps | One async function with awaited calls in order | Child tasks that assume order |
| Shared mutable state for a non-UI subsystem | A dedicated `actor` | A main-actor class holding unrelated subsystem state |
| CPU-heavy work that must leave the main actor | `nonisolated` or `@concurrent` function, or an actor | An `async` function that still runs on the caller's actor |
| General-purpose library API | `nonisolated` async API; let the caller choose isolation | Making the library main-actor isolated |
| Independent of actor and task-local state | `Task.detached`, with a documented reason | `Task.detached` as a default replacement for `Task` |
| Latency-critical start before the next suspension | `Task.immediate` (iOS 26+) | Heavy synchronous work before the first suspension |
| Work that outlives the app or runs while suspended | BackgroundTasks or background `URLSession` | In-memory `Task`; it cannot survive termination |

## 3. Actors and MainActor

```swift
@MainActor
@Observable
final class EditorModel {
    private let parser: TextParser

    init(parser: TextParser) { self.parser = parser }

    var isParsing = false
    private(set) var document: Document?

    func importText(_ text: String) {
        isParsing = true
        Task {
            defer { isParsing = false }
            do { document = try await parser.parse(text) }
            catch { /* set an error state */ }
        }
    }
}
```

- Mark UI-bound types `@MainActor`. With default Main Actor isolation in the app module, this is implicit; mark types explicitly in shared packages.
- Use an `actor` for mutable shared state that is not UI: caches, import queues, sync coordinators, token stores.
- Keep actors small and make their public methods return `Sendable` values.
- Pass `PersistentIdentifier`s, not `@Model` instances, across isolation boundaries. SwiftData background work goes in a `@ModelActor`.
- `@concurrent` (Swift 6.2+) marks a nonisolated async function that always runs on the concurrent thread pool. Use it for CPU work called from main-actor code.
- Prefer `nonisolated` for pure value type helpers.

## 4. Task lifetimes and cancellation

- `.task` and `.task(id:)` cancel automatically when the view disappears or the id changes.
- Model- or service-owned `Task`s should be cancelled on replacement, logout, deletion or explicit dismissal. Store the task handle.
- Cancellation is cooperative: call `try Task.checkCancellation()` at boundaries and in loops over large data; `Task.sleep` and network calls throw on cancellation.
- Use `.task(id: searchText)` with a short sleep or debounce for search:

```swift
.task(id: query) {
    do { try await Task.sleep(for: .milliseconds(250)) } catch { return }
    await model.search(query)
}
```

- Never block the main actor with synchronous I/O, heavy encoding, or image resizing. Use `@concurrent` or an actor.
- Use `swift-async-algorithms` only when you need operators such as debounce or throttle across streams; a task-id sleep is enough for a single view.

## 5. Event distribution

- **Observation:** a change to data a view or model reacts to. This is the default for app state.
- **AsyncSequence / AsyncStream:** streams of values, progress or results. Set a bounded buffer (`.bufferingNewest(_:)` / `.bufferingOldest(_:)`) and clean up in `onTermination`.
- **NotificationCenter:** existing system notifications via `NotificationCenter.notifications(named:object:)`; new messages can use `NotificationCenter.MainActorMessage` (synchronous on main) or `NotificationCenter.AsyncMessage` (async). Reduce to `Sendable` values before crossing actors; retain the observation token.
- **Combine:** existing publisher pipelines or APIs that expose publishers. At the edge, use `.values` in async code or `onReceive` in a view.
- **Never:** NotificationCenter as a global app event bus, for high-frequency state, or across process boundaries. Cross processes with App Group storage, a shared store, or files.

```swift
for await note in NotificationCenter.default.notifications(named: .syncFinished) {
    await MainActor.run { model.reload() }
}
```

## 6. Testing concurrency

- Swift Testing supports async tests directly. Mark UI-facing test suites and view tests `@MainActor`.
- Inject clocks and dates; avoid `Task.sleep` in tests where a fake clock or explicit continuation works. When sleeping, keep it short and add a timeout guard.
- Test actors through their public async API, and test state machine transitions as pure synchronous functions.
- Use `confirmation` to assert callbacks that fire asynchronously.
- Enable Thread Sanitizer in test runs during concurrency changes; use the Swift Concurrency instrument to find hangs and main-thread work before tuning.

## 7. Anti-patterns

- `DispatchQueue.main.async` / `DispatchQueue.global()` in new code.
- Completion-handler APIs wrapped in ad-hoc callbacks instead of `async/await`.
- `Task {}` in `onAppear` without cancellation.
- `@MainActor` on networking or persistence layers that do not touch UI.
- Mutable global state, singletons, or class references crossing actors without isolation.
- Unstructured tasks started in `init` that outlive the object without cancellation.

## Review checklist

- [ ] Swift 6 mode; isolation errors fixed rather than suppressed.
- [ ] UI types are `@MainActor`; non-UI shared state uses actors.
- [ ] View-bound async work uses `.task` / `.task(id:)`; user actions set loading state synchronously before `Task {}`.
- [ ] Dependencies passed across actors are `Sendable`; SwiftData uses `PersistentIdentifier` and `@ModelActor`.
- [ ] Task cancellation exists for long-running or user-triggered work.
- [ ] No GCD, `@unchecked Sendable`, or NotificationCenter event bus in new code.
