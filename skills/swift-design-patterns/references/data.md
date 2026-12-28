# Data, persistence and sync

SwiftData as the default store, CloudKit private sync, repository boundaries, offline writes, conflicts, migrations and networking.

## 1. Pick the store deliberately

| Need | Choice |
| :--- | :--- |
| Local-only data | SwiftData, default `ModelConfiguration` (no CloudKit) |
| Sync across one person's devices | SwiftData with `ModelConfiguration(..., cloudKitDatabase: .private("iCloud.com.example.App"))` |
| Collaboration between iCloud users or public data | CloudKit directly (shared/public database) or CKSyncEngine; SwiftData sync does not cover it |
| Server-backed app | Own networking and cache layer; SwiftData as local offline cache |
| Small preferences | `@AppStorage` or UserDefaults; not domain records |

SwiftData sync runs through Core Data's `NSPersistentCloudKitContainer` and supports the CloudKit **private** database only. There is no public sync-status API; expose your own pending state for records waiting to upload if the product needs it.

## 2. CloudKit-compatible model rules

Check every synced `@Model` before writing code:

| Rule | What to do |
| :--- | :--- |
| No `@Attribute(.unique)` and no `#Unique` | Enforce uniqueness in code. Insert through one repository or `@ModelActor` that fetches first; use deterministic IDs for records that can be created on two devices. |
| Relationships must be optional | To-one links are optionals; to-many links are optional arrays (`[Child]? = []`). |
| Every relationship needs an inverse | Set `@Relationship(deleteRule: .cascade, inverse: \Child.parent)` explicitly when SwiftData cannot infer it. |
| No `.deny` delete rule | Use `.cascade` or `.nullify`; enforce refusal in the repository. |
| Every attribute optional or has a declaration default | Put defaults on the property declaration (`var title: String = ""`); a default only in `init` does not count. |
| Production schema is additive | You cannot remove model types or existing attributes after promotion. Plan names and fields up front. |
| Schema initialisation in development | Initialise the CloudKit schema from `DEBUG`-only code through the Core Data integration before release. |
| Identifiers | Use a stable UUID plus `modifiedAt` / `updatedAt` for ordering and merges. |

```swift
@Model
final class Note {
    var id: UUID = UUID()
    var title: String = ""
    var body: String = ""
    var createdAt: Date = .now
    var updatedAt: Date = .now
    var deletedAt: Date?

    @Relationship(deleteRule: .cascade, inverse: \ChecklistItem.note)
    var items: [ChecklistItem]? = []

    init(title: String, body: String = "", updatedAt: Date = .now) {
        self.title = title
        self.body = body
        self.createdAt = updatedAt
        self.updatedAt = updatedAt
    }
}

@Model
final class ChecklistItem {
    var title: String = ""
    var isDone: Bool = false
    var note: Note?

    init(title: String, isDone: Bool = false) {
        self.title = title
        self.isDone = isDone
    }
}
```

## 3. Container and environment setup

```swift
@main
struct MyApp: App {
    let container: ModelContainer

    init() {
        do {
            let config = ModelConfiguration(
                "Main",
                schema: Schema([Note.self, ChecklistItem.self]),
                cloudKitDatabase: .private("iCloud.com.example.App")
            )
            container = try ModelContainer(for: Note.self, ChecklistItem.self, configurations: config)
        } catch {
            fatalError("Could not create store: \(error)")
        }
    }

    var body: some Scene {
        WindowGroup { RootView() }
            .modelContainer(container)
    }
}
```

- Enable the iCloud capability with CloudKit and the Background Modes capability with Remote notifications for sync.
- Choose the container identifier explicitly when the app has more than one.
- Initialise the schema in development with a `#if DEBUG` setup path and the Core Data CloudKit schema helper (`NSPersistentCloudKitContainer.initializeCloudKitSchema`).

## 4. Reading and writing

- **Views:** read with `@Query` (with a filter/sort when needed) and write through `@Environment(\.modelContext)`. This is the default; no repository required.
- **Background work:** use a `@ModelActor` and pass `PersistentIdentifier`s across isolation boundaries, never model instances.
- **Add a repository only when** the same access runs in the app, a Share Extension, App Intents, a widget and tests; a screen model needs a fake; or there are multiple data sources. Keep the protocol `@MainActor` with use-case methods returning `Sendable` value types; use `ModelActor` + `Sendable` DTOs for background callers.
- **Do not** create a generic `Repository<T>` over `ModelContext`. `ModelContext` already is the unit of work.
- **iOS 27 additions** (gate with availability if the target is lower): `ResultsObserver`, `HistoryObserver`, `@Attribute(.codable)` for Codable/third-party types, sectioned queries. For iOS 18 to 26 keep `@Query`, `HistoryDescriptor`, and a Codable blob or value conversion.

```swift
@MainActor
@Observable
final class NotesModel {
    private let context: ModelContext
    init(context: ModelContext) { self.context = context }

    func add(title: String, now: Date = .now) throws {
        context.insert(Note(title: title, updatedAt: now))
        try context.save()
    }

    func delete(_ note: Note) {
        context.delete(note)
        try? context.save()
    }
}
```

## 5. Offline writes, pending state, conflicts and reset

- Local writes are offline-first by nature with SwiftData. Reads come from the local store and never wait on CloudKit.
- Add an **outbox** only for work outside the store: file uploads, server calls, external side effects. Record it in the same `ModelContext` so it saves atomically with the data change.
- Use **last-write-wins** for merges the app performs (for example a delete tombstone vs a stale edit): compare `updatedAt`, prefer CloudKit server timestamps where available, and keep a tolerance window for clock skew.
- **Tombstones:** for records whose deletion must propagate or win over stale edits, keep a tombstone record with id, `deletedAt` and `updatedAt`; merges treat a newer tombstone as authoritative.
- **Reset epoch guard:** store an `epoch` in a settings record; reset bumps the epoch and clears records. Records carrying an older epoch are ignored on merge and deleted locally, so stale devices cannot restore pre-reset data.
- Keep merge logic in a pure, testable function; cover concurrent edits and delete-vs-edit in unit tests.

```swift
struct VersionStamp: Comparable, Sendable {
    let updatedAt: Date
    static func < (l: VersionStamp, r: VersionStamp) -> Bool { l.updatedAt < r.updatedAt }
}

func resolve<T: Timestamped>(local: T?, remote: T?) -> T? {
    switch (local, remote) {
    case (nil, let r), (let r, nil): return r
    case (let l?, let r?): return l.updatedAt >= r.updatedAt ? l : r
    }
}
```

## 6. Migrations and schema versioning

- Start with `VersionedSchema` and `SchemaMigrationPlan` when the model is expected to change; for a young app, a lightweight migration plan with one version is enough.
- Prefer additive, optional fields with defaults. Avoid renames; add a new field, migrate data, and stop writing the old one.
- CloudKit schema changes ship through app releases only; promote the development schema before release and test migration on a copy of real data.
- Test that the store opens from the previous schema version with sample data.

## 7. Import, export, files and Keychain

- **Export:** one Codable struct with a format version and every record type; write with `JSONEncoder` (`.sortedKeys`, `.iso8601`) and `FileDocument` / `ShareLink` or `.fileExporter`.
- **Import:** decode into DTOs first, validate, then upsert by stable id in one context. Rerunning the import must update, never duplicate. Report counts (found, imported, skipped) to the UI.
- **Files:** store user documents in the app container (or App Group container when shared with an extension); use `FileManager.urls(for: .documentDirectory, in: .userDomainMask)` and relative paths in the store.
- **Keychain:** tokens and secrets go in Keychain (or shared Keychain access group), never UserDefaults. Wrap it in a small protocol so tests use a fake.

## 8. Networking

- Use `URLSession.shared.data(for:)` with `async/await`, `URLRequest`, `JSONDecoder`; pass a custom `URLSession` for tests or configuration.
- Model errors in a small `enum` (transport, HTTP status, decoding, cancelled) and map to user messages at the UI edge.
- Decode into `Sendable` DTOs, then map to domain types; do not decode directly into `@Model` objects off the main actor.
- Retry only idempotent requests; use a small backoff and respect cancellation.
- Cache aggressively at the boundary or rely on SwiftData as the local cache; do not add a second cache layer without a trigger.
- Use `URLSessionConfiguration.ephemeral` with a custom `URLProtocol` stub for tests, or inject a protocol client.

```swift
protocol HTTPClient: Sendable {
    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse)
}

struct LiveHTTPClient: HTTPClient {
    let session: URLSession = .shared
    func send(_ request: URLRequest) async throws -> (Data, HTTPURLResponse) {
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw URLError(.badServerResponse) }
        return (data, http)
    }
}
```

## 9. Tests and previews

- In-memory store: `ModelConfiguration(isStoredInMemoryOnly: true, schema: Schema([Note.self, ChecklistItem.self]))`, in a helper that returns both container and context.
- Preview helper: in-memory container seeded with a few sample records.
- Test merge, tombstone, epoch and import-idempotency as pure function tests.
- Test a second container with iCloud sync disabled; manual test sync on two devices before release.

## Review checklist

- [ ] Store choice and CloudKit database are explicit; container identifier named.
- [ ] Synced models: optional relationships, explicit inverses, no unique constraints, no `.deny`, declaration defaults.
- [ ] Views use `@Query` and the model context unless a repository has a stated reason.
- [ ] Background work uses `@ModelActor` and `PersistentIdentifier`.
- [ ] Writes save locally first; nothing blocks a save on network or CloudKit.
- [ ] Merge, tombstone and epoch rules are pure and tested.
- [ ] Import is idempotent by stable id; export is versioned.
- [ ] Schema changes are additive and versioned; dev schema initialised before release.
