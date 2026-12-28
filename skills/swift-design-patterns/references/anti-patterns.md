# Anti-patterns, outdated advice and review checklist

Use this file when auditing or refactoring Swift code, or when a pattern is being justified.

## 1. Smells and red flags

| Smell | Why it hurts | Fix |
| :--- | :--- | :--- |
| ViewModel per view, copying `@Query` results | Duplicates the source of truth, adds sync bugs | Read `@Query` directly; add a screen model only for draft/derived logic |
| `ObservableObject` and `@Published` in new code | Older observation system; whole-object invalidation | `@Observable` with `@MainActor`, `@State`, `@Environment` |
| `@StateObject` / `@ObservedObject` / `@EnvironmentObject` in new code | Tied to ObservableObject | `@State` + `@Observable`, `.environment(model)` |
| `NavigationView` | Deprecated navigation model | `NavigationStack` or `NavigationSplitView` with value destinations |
| `@Attribute(.unique)` or `#Unique` on synced SwiftData models | CloudKit cannot enforce uniqueness | Enforce uniqueness in the repository/model actor |
| Non-optional relationships on synced models | CloudKit store fails to load | Optional relationships with explicit inverses |
| Attribute required but no declaration default | Store fails to load with CloudKit | Give every attribute a declaration default or make it optional |
| `.deny` delete rule on synced models | Unsupported by CloudKit | Use `.cascade` or `.nullify`, check in code |
| ModelContext or @Model passed across actors | Data race crashes and invalidation bugs | `@ModelActor`, `PersistentIdentifier`, Sendable DTOs |
| `DispatchQueue.main.async` / GCD in new code | Mixes concurrency models | Structured concurrency, `@MainActor` |
| `Task {}` in `onAppear` or `init` without cancellation | Leaks work, duplicate tasks | `.task` / `.task(id:)`, store and cancel task handles |
| Completion handlers wrapped ad hoc | Untestable, easy to lose cancellation | `async/await`, structured tasks |
| `@unchecked Sendable` to silence errors | Real races remain | Fix isolation or pass a value |
| Singleton services called from models/views | Hidden global state, untestable | Initialiser injection, `.environment` |
| `Repository<T>` over `ModelContext` | Re-implements the unit of work | `@Query` in views; narrow repository for shared access |
| Custom event bus via NotificationCenter | Hidden coupling, untestable | Observation, direct model calls, AsyncStream |
| One protocol per class by default | Ceremony with no seam | Protocol only at a tested/replaced boundary |
| Generic `AnyView` and type erasure in view code | Kills diffing and performance | `@ViewBuilder`, concrete types, generics |
| Heavy work in `body` or `init` of a view | Hangs and re-renders | `.task`, computed model, caching |
| Shared state passed as many `Binding`s | Prop drilling and mistakes | `@Observable` shared via `.environment` |
| Notification permission at launch; duplicate IDs | Bad UX, duplicate notifications, denial | Ask in context; stable IDs; cancel on completion |
| Extension target duplicating fetch logic | Divergence and failures | Shared package, App Group store |
| Using a third-party architecture library for a small app | High cost, second source of truth | Model-View + platform APIs |

## 2. Outdated advice and its replacement

| Outdated advice | Modern replacement |
| :--- | :--- |
| MVVM with a ViewModel for every view | Model-View with Observation; screen models only for draft/testable logic |
| `ObservableObject`, `@Published`, `@StateObject` | `@Observable`, `@State`, `@Environment` |
| Combine for all state and events | Observation for state; AsyncSequence for streams; Combine at publisher edges |
| GCD / DispatchQueue for async | Structured concurrency, actors, `@MainActor` |
| `NavigationView` and `NavigationLink(destination:)` | `NavigationStack` / `NavigationSplitView` with value routes |
| Coordinator per screen | One router with a Route enum when external entry points exist |
| `@State` init assignment plus inline default | Initialise once with `State(initialValue:)` or a default, not both |
| Clean Architecture with mappers at every boundary | Small modules with inward dependencies; map only at real boundaries |
| TCA as a default | Only when already adopted or explicitly accepted; do not run beside SwiftData as a second truth |

## 3. Rationalisation buster

When you catch yourself saying any of these, stop:

- "It will be easier to test later." Add the pattern when the test is being written.
- "Every screen should look the same." Consistency comes from shared components and state rules, not a ViewModel per screen.
- "We may need another data source." Add the repository when the second source arrives.
- "This is best practice." Name the trigger, the cost, and the simpler alternative ruled out.
- "Apple's sample is too simple." Apple's samples show the platform default; complexity must be earned by the app's needs.
- "The linter said so." Fix the isolation or naming, do not silence it.

## 4. Review checklist

**Architecture and state**

- [ ] Smallest sufficient shape: Model-View unless a trigger justified more.
- [ ] One source of truth per piece of state; owner is explicit.
- [ ] New models are `@Observable` (and `@MainActor` when UI-facing); no `ObservableObject` in new code.
- [ ] Views read SwiftData with `@Query`; writes go through the model context or a narrow repository.
- [ ] Navigation uses value-based `NavigationStack` / `NavigationSplitView`; router only when external entry points exist.

**Data and sync**

- [ ] CloudKit-compatible models: optional relationships with inverses, no unique constraints, declaration defaults, no `.deny`.
- [ ] Background data work on a `@ModelActor`; `PersistentIdentifier` across actors.
- [ ] Writes local first; outbox only for external side effects; merge/tombstone/epoch rules pure and tested.
- [ ] Import idempotent; export versioned; migrations additive.

**Concurrency and system integration**

- [ ] Swift 6 mode; no `DispatchQueue` or `@unchecked Sendable` in new code.
- [ ] `.task` / `.task(id:)` for view work; cancellation for user-triggered tasks; `@concurrent` for CPU work.
- [ ] Intents and extensions call shared services in packages; App Group wiring consistent; per-target deployment floors checked.
- [ ] Notification permission in context; stable IDs; suppression on completion.

**Quality**

- [ ] New tests use Swift Testing; SwiftData uses in-memory containers; fakes are hand-written.
- [ ] No secrets in UserDefaults or xcconfig; Keychain behind a protocol.
- [ ] Accessibility, localisation, privacy manifest and release checks covered where relevant.
- [ ] No placeholder content or invented metrics.

## 5. When to stop refactoring

Stop when the only remaining change is stylistic, when the abstraction would have one user, or when the cost of the pattern exceeds the cost of the change it prevents. Record the trigger that justified each pattern, so a later reader knows why it exists.
