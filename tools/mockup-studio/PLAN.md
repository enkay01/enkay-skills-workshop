# Plan

## Goal

Build a general-purpose visual review studio for agent-generated assets, plus the run bundle protocol that feeds it. The product is the loop: generate several candidates, review them side by side, mark what is wrong on a specific candidate, and have the next generation answer that feedback.

## Acceptance check

An agent emits three generations of one real asset through the run bundle contract. All three appear in the studio without manual file handling. Two regions on one generation are annotated. The packet is exported. An agent produces a revision that addresses both annotations and leaves unannotated regions unchanged. The review is completable without editing files by hand.

## Principles

- General purpose. No assumption about one game, project or asset type.
- Local first. The app and the CLI run on the reviewer's machine.
- Runs are immutable. Review data lives outside run bundles.
- Anchors are normalized. Annotations survive resolution and viewport changes.
- Viewers are plugins. The review core does not know about file formats.
- The packet is the interface. An agent should be able to act on it with no copy-paste.

## Stack

| Concern | Choice |
| --- | --- |
| Runtime | Node.js 20 or newer |
| Language | TypeScript |
| App | React with Vite |
| Server | Hono on Node |
| Watching | chokidar |
| Schemas | Zod |
| Image crops | sharp |
| 3D | three.js |
| CLI | commander |
| Tests | Vitest, with Playwright for browser checks |

One package keeps onboarding to `npm install` and one build. Folders own the boundaries. A workspace split can come later if a viewer is published separately.

## Storage

Review data lives in `<project>/.mockup/`:

```
.mockup/
  reviews/<review-id>.json
  crops/<review-id>/<annotation-id>.png
  exports/<review-id>-<timestamp>/
```

An optional `mockup.config.json` at the project root sets run roots, ignore patterns and server defaults. The studio never writes to a run bundle.

## Phases

### P0: Scaffold (done)

Project folder, README, protocol drafts and source folder boundaries. No features.

### P1: Protocol and CLI ingest

- Zod schemas for run manifests and review packets.
- Discovery under a project root, with validation errors that name the file and field.
- CLI: `mockup validate`, `mockup list`, `mockup ingest <bundle> --into <project>`.
- Fixtures for good and bad bundles, with unit tests.
- Exit when a generated bundle is found, validated and listed.

### P2: Local server and contact sheet

- The server opens a project root, watches it and pushes changes over SSE.
- Asset grouping and lineage from `parentGeneration` and `addresses`.
- Web shell with a contact sheet grouped by asset and a generation detail view.
- Read-only file serving with a path allowlist.
- Exit when dropping a bundle into the project makes it appear without a refresh.

### P3: Viewer plugins and compare

- Plugin interface and registry.
- Raster and SVG viewer with zoom and pan.
- Side-by-side compare for any number of generations, with shared view state where the viewer supports it.
- 3D viewer with orbit and a shared camera across compared generations.
- Type specimen viewer with adjustable size and sample text.
- UI mockup viewer and icon set viewer at several sizes.
- Two-generation diff: pixel diff for 2D, side by side for the rest.
- Exit when each built-in asset type opens in its viewer and 3D compare keeps the camera in sync.

### P4: Annotation and review lifecycle

- Region selection over a specific generation.
- Annotation with note, severity and status.
- Normalized anchor, plus view state for 3D.
- Automatic crop with surrounding context.
- Statuses: open, accepted, rejected.
- Revision view that lists the annotations a generation claims to address.
- Exit when an annotation survives a window resize and its crop matches the marked region.

### P5: Packet export and revise

- Packet folder with `packet.json`, `summary.md`, `instruction.md` and `crops/`.
- CLI `mockup export` and `mockup revise`, plus the same actions in the app.
- Revise output: a brief and a next-run manifest template with the parent and addressed annotation ids filled in.
- Exit when a packet exported from the app runs through revise and produces a brief another agent could execute without editing.

### P6: Acceptance and demo project

- `examples/demo-project` with a script that emits three generations of one asset.
- End-to-end test: discover, annotate two regions, export, revise.
- A revision generation that addresses both annotations, checked with a masked diff that reports changed pixels inside and outside the annotated regions.
- Exit when the acceptance check passes on a fresh checkout with no manual file edits.

### P7: Delivery review

- Run the council on the delivered app.
- Run the frontend checks with real screenshots at desktop and mobile widths.
- Fix findings, then hand over for the user's UI redesign test.

## Decisions and defaults

- Name: Mockup Studio. Folder `tools/mockup-studio`, CLI `mockup`, data directory `.mockup/`.
- Bundle discovery: every directory with a `manifest.json` whose `schema` is `mockup/run@1`, under the project root, skipping `.git`, `node_modules` and `.mockup`.
- Manifest filename: `manifest.json` inside the bundle folder.
- Annotation anchors: a normalized rectangle in media space for 2D, and a normalized canvas rectangle plus camera state for 3D.
- Severity: `blocker`, `major`, `minor`.
- Status: `open`, `accepted`, `rejected`.
- Compare: client side, any number of generations, shared state through one store.

## Resolved decisions

1. Name: Mockup Studio. Folder `tools/mockup-studio`, CLI `mockup`, data directory `.mockup/`.
2. Review data stays inside each project, under `.mockup/`.
3. HTML mockups: ship option B first. See the scope note below.
4. The 3D viewer is the second viewer after raster.
5. Diff is a pixel diff for 2D and side by side for every other type.

## HTML mockups

The question is how much HTML support belongs inside Mockup Studio, compared with letting agents write plain HTML and presenting the result like any other generation.

Option A, full integration:
- Render HTML in a sandboxed iframe with viewport presets.
- Overlay annotation on the iframe and capture the marked region as an image.
- Diff two HTML generations by screenshot.
- Extra work: iframe viewer and sandbox policy (small), annotation overlay (small), reliable capture (large, because it needs either a headless browser such as Playwright on the server or a same-origin iframe plus an HTML-to-image library with known gaps), screenshot diff (medium), and tests for each path.
- Estimate: most of a week, with the capture path as the fragile part.

Option B, HTML as a source file:
- The agent writes `index.html` plus a screenshot such as `mockup.png`.
- The run bundle lists the PNG as primary and the HTML as source.
- The studio reviews the PNG with the raster viewer, so annotation, crops, diff and export work unchanged.
- The UI viewer shows the HTML in a sandboxed iframe for a live look and offers "open in browser".
- A small skill tells agents how to emit both files and how to take the screenshot.
- Extra work: iframe preview tab (small), skill (small), and an optional `mockup screenshot` command that uses Playwright only when it is installed (small to medium).
- Estimate: a day or two.

Recommendation: option B first. The review loop needs a stable pixel surface for annotation and crops, and HTML stays available as the source of truth. If live DOM annotation is needed later, the viewer plugin interface can add it without changing the review core.

## Risks

- 3D annotation and crop depend on the viewer exposing a reproducible camera and a canvas capture. If that proves unreliable, v1 can restrict annotation to 2D and keep 3D for compare.
- Cropping SVG, fonts and HTML needs each viewer to capture its own region. The plugin interface owns that, and a missing capture falls back to a screenshot of the viewer surface.
- Watching large project roots can be noisy. Run roots from the config keep it bounded.

## Next round

From the council review and its open caveats:

- Show a revision's crop next to the same region of the new generation in a dedicated surface, not only as an overlay in compare.
- Run one revision with a real image agent against an exported packet and keep the result as a fixture.
- Add a mask PNG per annotation to the packet so inpainting pipelines can enforce the unchanged-outside rule.
- Move and resize an annotation rectangle, not only edit and delete it.
- Give non-image assets a preview image, or render a live thumbnail, instead of a type label in the contact sheet.
- Extend live HTML annotation beyond the iframe capture limit.
- Add a type fixture and browser coverage for type and icon annotation.

## Verification

```bash
npm run typecheck
npm test
npm run build
npm run ui:check
```

`npm run ui:check` needs the studio running on the demo project at port 4517. It passes 14 checks at 1440px and 390px.

## Status

P0 to P7 are complete for v0.1. The council converged with no blockers (GLM-5.3 5, DeepSeek V4.1 4, MiniMax M4 3), and the browser UI check passes.

A UX pass followed the first review of the studio itself: one-click Annotate that creates the review, a compact generation strip with an explicit compare mode, a dedicated mockup page with a floating generation switcher and arrow-key navigation, hash routes for every view, page scrolling in the workspace, and tighter 3D framing.

The light-table direction was then locked from the `studio-look` review and folded into the live shell: a persistent asset rail, one stage, a filmstrip of generations and the review inspector, with the solo view kept as a secondary surface.

A second gauntlet replaced the look. Three builders, one per frontend design skill, produced Ledger, Night desk, Blueprint and then Harbor, Forest rail and Condition report. The accepted direction was Harbor: cool stone and navy, three type sizes, plain filmstrip thumbnails, no glow, no cream and no decorative grids. It was folded into the studio then, and was replaced on 2026-12-24 by the FigCraft editor app taste in the Taste pass below. The permanent anti-slop bar is `docs/anti-slop.md`.

Generation pruning shipped with it: `mockup prune` and a delete control on every filmstrip frame. A prune removes the bundle, the annotations and crops on it, clears links to it and removes exported packets that name it. It refuses to orphan later generations unless the delete cascades.

The remaining caveats are in Next round.

## Taste pass, 2026-12-24

The demo acceptance check was removed. Taste was measured from the Figma editor app and the installed FigCraft app (not their marketing sites) and kept as canvases in `taste/figma-app` and `taste/figcraft-app`. The FigCraft editor app direction won: dark studio chrome (#1e1e1e, #2c2c2c, #383838), white artwork stage, mint #00de90 signal, Inter and Geist Mono. The studio stylesheet and design-direction doc now hold that direction.
