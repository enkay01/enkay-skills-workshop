# System integration: App Intents, Share Extension, notifications

How system surfaces reach the same data and actions as the app. The rule: each surface is a separate entry point or process, so shared logic lives in a shared package or model layer, and the system framework sits behind a small adapter.

## 1. App Intents

Apple's direction: App Intents is the gateway to app actions and data for Siri, Shortcuts, Spotlight, widgets and Apple Intelligence.

- An `AppIntent` declares a localized title and description, its parameters, and `perform()` returning a result or throwing an error.
- `AppEntity` has a stable identifier, a query for resolution and display properties. Use `AppEnum` for option sets. Prefer intent-specific `AppEntity` models over exposing `@Model` types directly.
- Reuse built-in app schema domains for common actions; add one parameterized intent per action rather than many near-duplicates.
- Register phrases with `AppShortcutsProvider` and `AppShortcut` entries.
- Intents should be thin: resolve inputs, call the same repository/service the app uses, return a result. Do not put persistence or networking logic inside `perform()`.
- Intents declared in a Swift package need an `AppIntentsPackage` conformer.
- Test with the `AppIntentsTesting` framework and Apple's verification guidance, alongside unit tests of the underlying service.

```swift
struct AddItemIntent: AppIntent {
    static var title: LocalizedStringResource = "Add Item"
    static var description = IntentDescription("Adds an item to your list.")

    @Parameter(title: "Title")
    var title: String

    @Parameter(title: "List")
    var list: ListEntity?

    @MainActor
    func perform() async throws -> some IntentResult & ProvidesDialog {
        try await ItemService.sharedOrInjected.add(title: title, listID: list?.id)
        return .result(dialog: "Added \(title).")
    }
}
```

Build the shared service graph in one place (for example a small `AppDependencies` type resolving the model container and repositories) so intents, views and extensions use the same wiring.

## 2. Share Extension

- A Share Extension is a separate target with the `com.apple.share-services` extension point, receiving `NSExtensionItem` values (text, URL, images) from the share sheet.
- Extensions cannot depend on the app target. Put shared models, storage and logic in a local Swift package, and let the extension depend on that package.
- The extension gets its own short lifetime. Write received content locally and return quickly; do the heavier import or sync work in the app or a background task.
- To share a SwiftData store with the extension, use an App Group container (`ModelConfiguration(..., groupContainer: .identifier("group.com.example.App"))`) and the same App Group entitlement in both targets. Alternatively use a small shared file or shared UserDefaults for the capture payload.
- Validate and normalise input in the extension; drop empty or duplicate payloads using a stable id so repeated shares create one item.
- Test the parse and import pipeline as pure functions in the shared package; UI-test the extension manually.

```swift
final class ShareViewController: UIViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        Task { @MainActor in
            let texts = (extensionContext?.inputItems as? [NSExtensionItem])?
                .flatMap { $0.attachments ?? [] }
            await SharedInbox.enqueue(texts: texts ?? [])
            extensionContext?.completeRequest(returningItems: nil)
        }
    }
}
```

## 3. Local notifications

- Ask for authorization when a feature first needs it, not at launch. Do not prompt again after denial; offer a Settings link instead.
- Schedule with `UNUserNotificationCenter` and `UNCalendarNotificationTrigger` (or time-interval). Use stable identifiers per event and date so rescheduling replaces instead of duplicating.
- Register categories and actions with `UNNotificationCategory` when the notification carries actions.
- Suppress notifications when the triggering work is already done; check state at schedule time and cancel pending requests on change.
- Keep the content concrete and short. Avoid guilt or urgency framing.
- Wrap the center in an adapter (see [patterns.md](./patterns.md)) so scheduling is testable with a fake, and inject a clock or date provider.
- Handle notification responses through the same router or intent as deep links, so a tap opens the right screen.

```swift
actor NotificationAdapter {
    private let center = UNUserNotificationCenter.current()

    func schedule(id: String, at components: DateComponents, title: String, body: String) async throws {
        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        try await center.add(UNNotificationRequest(
            identifier: id,
            content: content,
            trigger: UNCalendarNotificationTrigger(dateMatching: components, repeats: false)
        ))
    }

    func cancel(ids: [String]) { center.removePendingNotificationRequests(withIdentifiers: ids) }
}
```

## 4. Cross-target ownership

| Concern | Owner | Rule |
| :--- | :--- | :--- |
| Models, repositories, services | Shared Swift package | App, intents, extensions and widgets depend on it |
| App Group container, shared files | Shared package helper | Same group id and entitlement in all targets using it |
| App-specific UI | App target | Extensions never depend on the app target |
| Intent wiring | Shared package or app | Use `AppIntentsPackage` for package-declared intents |
| Deep-link route decoding | Shared package | One `Route` type used by app, intents and notifications |

- Check the deployment target of every target separately; extensions often have a different floor.
- Keep secrets and tokens in a shared Keychain access group, not in shared files.
- Background refresh (CloudKit pushes, `BGTaskScheduler`) belongs to the app target, not extensions.

## 5. Anti-patterns

- Duplicating fetch/parse logic in the extension target.
- Intents writing directly to storage with their own container setup.
- Asking for notification permission at first launch.
- Notification identifiers derived from timestamps, causing duplicates.
- Sharing data through a global mutable file without App Group entitlements.

## Review checklist

- [ ] Shared logic lives in a package; extension targets have no app dependency.
- [ ] Intents call shared services; entities use stable identifiers.
- [ ] App Group container shared consistently; deployment floors checked per target.
- [ ] Notification permission requested in context; scheduling replacing by stable id; cancellation on completion.
- [ ] System surfaces route through one shared route/deep-link type.
