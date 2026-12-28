# Testing, modularity and delivery

What a modern Swift project defaults to: Swift Testing, local packages, clean targets, accessibility, localisation, privacy and release checks.

## 1. Test framework

- **Swift Testing** is the default for new unit, integration and UI tests: `@Test`, `#expect`, `#require`, `@Suite`, parameterised tests with `arguments:`, tags, and known-issue handling. Import `Testing` only in test targets.
- **XCTest** remains for performance tests (`measure`, `XCTMetric`), Objective-C exception tests, and legacy tests being moved. Swift Testing and XCTest can coexist in one target and be migrated test by test.
- Write one behaviour per test, names in plain sentences or backticks, arrange-act-assert. Tests must pass in any order and in parallel.
- Prefer parameterised tests for tables of inputs.

```swift
import Testing
@testable import MyFeature

@MainActor
struct DraftQuestTests {
    @Test func cannotSaveEmptyTitle() {
        let model = DraftQuestModel()
        #expect(!model.canSave)
    }

    @Test(arguments: ["", "   "])
    func rejectsBlankTitles(_ title: String) {
        let model = DraftQuestModel()
        model.title = title
        #expect(!model.canSave)
    }
}
```

## 2. Test doubles and boundaries

- Put every external boundary behind a protocol owned by the consuming module, injected through the initialiser.
- Hand-write fakes that record calls and return scripted results. Use mock frameworks only when a fake is impractical.
- Inject clocks, UUID generation, date providers and system adapters; test state machines and merge logic as pure functions.
- For SwiftData, use `ModelConfiguration(isStoredInMemoryOnly: true)` with a fresh container and main context per test.
- Add `swift-dependencies` only when app-wide overrides are needed.

```swift
@MainActor
func makeInMemoryContext() throws -> ModelContext {
    let config = ModelConfiguration(isStoredInMemoryOnly: true, schema: Schema([Note.self, ChecklistItem.self]))
    let container = try ModelContainer(for: Note.self, ChecklistItem.self, configurations: config)
    return container.mainContext
}
```

## 3. UI tests and snapshots

- UI tests (XCTest) cover critical journeys and recorded bug regressions only. Use accessibility identifiers, launch arguments for test mode, and `@MainActor` suites.
- Run `performAccessibilityAudit` on main screens in tests.
- Snapshot tests are optional, for leaf views and formatted output; pin the simulator runtime, record deliberately, and review snapshot changes in pull requests. Never bulk-record snapshots.

## 4. Modularity with local Swift packages

- Default layout: an app target plus local Swift packages. A thin app target wires everything; features live in packages.
- Suggested modules: `Core` (shared domain types and utilities), `Data` (SwiftData models, repositories), `DesignSystem`, and one package per feature with `Domain`, `Data` and `UI` targets if it grows.
- Dependencies point inward: UI depends on Domain; Data depends on Domain; the app target wires live implementations. Domain does not import SwiftData, SwiftUI or UIKit unless it is deliberately a data module.
- Extensions and widgets depend on packages, never on the app target. Packages declaring App Intents need an `AppIntentsPackage` conformer.
- Use `internal` by default; `public` only for cross-module API.
- Make modules when the dependency rule is clear, not up front. One package plus the app target is a fine start.

```text
App target          -> FeatureUI, FeatureDomain, Data, DesignSystem
FeatureUI package   -> FeatureDomain, DesignSystem
FeatureDomain       -> Core (value types only)
Data package        -> Core, SwiftData; FeatureDomain protocols
Share Extension     -> Data, Core
Tests               -> package targets, @testable import
```

## 5. Project settings and schemes

- One shared scheme per target plus an umbrella app scheme. Use shared schemes in source control.
- Debug and Release configurations from a shared base xcconfig plus per-configuration files; no secrets in xcconfig.
- Test plans: `Unit` for fast local and pull-request runs; `All` adds UI and accessibility tests. Select tests by Swift Testing tags where useful.
- Static analysis options and strict concurrency settings visible; Swift 6 language mode on.
- Format with `swift format` and a committed `.swift-format`; gate pull requests with `swift format lint --strict --recursive .`. Add SwiftLint only if requested, with a committed config.

## 6. API design, accessibility, localisation and privacy

- Follow the Swift API Design Guidelines: clarity at the call site, names by side effects, booleans as assertions, documentation comments on declarations.
- Accessibility: Dynamic Type with scaling to at least 200%, WCAG AA contrast (4.5:1 up to 17 pt, 3:1 at 18 pt or bold), targets at least 44x44 pt, labels for custom controls, no colour-only meaning, Reduce Motion and Increase Contrast respected.
- Localisation: String Catalogs from day one, `Text` and `String(localized:)`, `FormatStyle` for dates, numbers and measurements, leading/trailing anchors for right-to-left.
- Privacy: request data only when a feature needs it, write specific purpose strings, include `PrivacyInfo.xcprivacy` (data types, required-reason APIs, tracking domains) in targets that need it, provide account deletion when account creation exists.

## 7. Release checks before calling an app done

- Test on device; remove placeholders; public APIs only; current SDK; deprecated APIs phased out.
- App Privacy answers from the Xcode privacy report match the manifest; export compliance answered.
- TestFlight build installs and syncs on two devices; iCloud account loss handled gracefully.
- App Review guidelines checked: 2.1 completeness, 2.3.1 accurate metadata and screenshots, 4.2 minimum functionality, 5.1.1 privacy and account deletion.
- CI options: Xcode Cloud or GitHub Actions macOS runners; pin the Xcode version; keep UI tests off the pull-request fast path.

## 8. Documentation conventions

- A short README and architecture note per module: dependency rule, state ownership, data flow.
- Doc comments on every public declaration; comments explain why, not what.
- Keep design and behaviour notes next to the code they describe.

## Review checklist

- [ ] Swift Testing used for new tests; XCTest only where it is the right tool.
- [ ] External boundaries behind protocols owned by the consuming module; fakes are hand-written.
- [ ] SwiftData tests use in-memory containers; no real CloudKit in unit tests.
- [ ] Extensions depend on shared packages, not the app target; per-target deployment floors checked.
- [ ] Swift 6 mode and formatting checks run on pull requests.
- [ ] Accessibility, localisation and privacy checks covered before release.
