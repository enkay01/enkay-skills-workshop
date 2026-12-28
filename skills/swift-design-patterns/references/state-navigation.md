# State and navigation

How state is owned, shared and bound in modern SwiftUI, and how navigation is driven from values. Apple's baseline: data flow first, architecture second.

## 1. Ownership rules

| State | Owner | Share or bind | Rule |
| :--- | :--- | :--- | :--- |
| Transient view state: sheet, edit mode, focused field, selection | `@State private` in the highest view that needs it | Pass a value, or a `Binding` to a child | Do not persist it or copy it into a second `@State` |
| Feature or app model (`@Observable` class) | `@State private var model = Model()` at the feature root or `App` | Pass the reference, `.environment(model)` + `@Environment(Model.self)`, `@Bindable` for bindings | One owned reference; views do not create their own copies |
| Persisted domain data | SwiftData container | `@Query` in views, `@ModelActor` for background work | One store is the truth; do not mirror it in another observable model |
| User preferences, small flags | `@AppStorage` | Binding where needed | Not for domain records |
| Custom environment values | `@Entry var value = defaultValue` on `EnvironmentValues` | `.environment(\.value, newValue)` | Give a stable default |
| Existing `ObservableObject` code | `@StateObject` / `@ObservedObject` | `@EnvironmentObject` | Keep during migration; new code uses `@Observable` |

### `@Observable` model the Apple way

```swift
@MainActor
@Observable
final class LibraryModel {
    private let repository: LibraryRepository
    var searchText = ""
    private(set) var items: [LibraryItem] = []

    init(repository: LibraryRepository) { self.repository = repository }
    func load() { items = repository.all() }
}

struct LibraryView: View {
    @State private var model: LibraryModel
    init(repository: LibraryRepository) { _model = State(initialValue: LibraryModel(repository: repository)) }

    var body: some View {
        @Bindable var model = model
        List(model.items) { ItemRow(item: $0) }
            .searchable(text: $model.searchText)
    }
}
```

- Views re-render only for properties `body` reads. Split a large model so unrelated views do not observe each other's fields.
- Do not mark stored properties `private` if `body` reads them through `@Bindable`; use `private(set)` for read-only state.
- `@Observable` classes are reference types. Pass them as references, not values.

### Swift 6.4 / iOS 27 note: `@State` is a macro

In apps built with the iOS 27 SDK, `@State` is implemented as a macro that avoids re-evaluating the initial value. Mostly source-compatible, with exceptions:

- Do not give a `@State` property an inline default and also assign it in `init`.
- Non-`@State` stored properties must be initialised before `@State` in `init`.
- Avoid composing `@State` with other property wrappers or macros.

Prefer `State(initialValue:)` in `init` for models that need dependencies.

## 2. What goes where

- `@State`: view-owned value or reference type; survives re-renders, dies with the view.
- `@Binding`: two-way access to state owned by an ancestor; never create a binding to a temporary value.
- `@Environment(Type.self)`: shared `@Observable` service or model injected at the app or feature root.
- `@Environment(\.modelContext)`: main-actor SwiftData context for inserts, edits, deletes.
- `@Bindable`: bindings into an `@Observable` model passed in as a `let` (for `TextField`, toggles, pickers).
- `@AppStorage` and `@SceneStorage`: small non-domain preferences and restoration; not a database.

## 3. Navigation: values and typed routes

Apple's direction: use `NavigationStack` or `NavigationSplitView` with value-based destinations.

```swift
enum Route: Hashable, Codable, Sendable {
    case detail(Item.ID)
    case settings(SettingsTab?)
}

struct RootView: View {
    @State private var router = AppRouter()
    @Environment(\.modelContext) private var context

    var body: some View {
        @Bindable var router = router
        NavigationStack(path: $router.path) {
            HomeView()
                .navigationDestination(for: Route.self) { route in
                    switch route {
                    case .detail(let id): DetailView(itemID: id)
                    case .settings(let tab): SettingsView(tab: tab)
                    }
                }
        }
        .environment(router)
    }
}
```

- Keep `navigationDestination` outside lazy containers (`List` rows, `LazyVStack` children) so destinations are registered reliably.
- Use `NavigationSplitView` for iPad/macOS two-column layouts.
- Use `NavigationPath` only when the path must hold mixed, non-`Codable` types; a typed `[Route]` array is simpler and restorable.
- `NavigationLink(value:)` for row navigation; the whole row is the target, with one chevron, not a "View" button per row.

### When to add a router

Add `AppRouter` when something outside the view hierarchy must open a screen:

- App Intents, Shortcuts, notification taps, deep links (`.onOpenURL`), or state restoration.
- A multi-step flow where later steps depend on earlier answers.

```swift
@MainActor
@Observable
final class AppRouter {
    var path: [Route] = []

    func open(_ route: Route) { path.append(route) }
    func handle(_ url: URL) {
        guard let route = Route(deepLink: url) else { return }
        path = [route]
    }
    func popToRoot() { path.removeAll() }
}
```

- Keep the router focused on navigation state. It calls no SwiftData or services; views and models do the work.
- Sheet and popover presentation state can live in `@State` and be driven from `router` with `.sheet(item:)` or `.fullScreenCover`.
- Do not create a coordinator per screen. One router at the root, or one per feature that has external entry points.

### Deep links and restoration

- Decode URLs into `Route` values first; treat malformed or unknown links as no-ops.
- For typed paths, SwiftUI can restore `NavigationPath` from `.navigationDestination` state; with a custom router, store the route array in `SceneStorage` or a small Codable store.
- Notification payloads and App Intent results should carry a route identifier, not a UI object.

## 4. Anti-patterns

- `ObservableObject` and `@Published` in new code.
- `NavigationView` in new code; use `NavigationStack` or `NavigationSplitView`.
- Copying `@Query` results into `@State` on appear; read the query directly.
- Passing a `Binding` through many layers instead of sharing an `@Observable` model via the environment.
- A ViewModel per screen for plain list/detail views.
- Navigation side effects in `body`; call `router.open` from actions or `.task`.
- Storing large data in `@AppStorage`.

## Review checklist

- [ ] Each state has one owner; shared state uses `.environment`, not duplicated `@State`.
- [ ] New models are `@Observable` and, where UI-facing, `@MainActor`.
- [ ] Views read SwiftData with `@Query`; writes go through `@Environment(\.modelContext)` or a repository.
- [ ] Navigation uses `NavigationStack` / `NavigationSplitView` with value destinations.
- [ ] A router exists only with an external entry point or a multi-step flow.
- [ ] No `ObservableObject`, `NavigationView`, or `@State` default-plus-init assignment in new code.
