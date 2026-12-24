# Mockup Studio

Mockup Studio is a local app for reviewing visual assets that agents generate. It shows every candidate in a contact sheet, lets you mark exactly what is wrong on one candidate, and turns that review into the brief for the next generation run.

The loop:

1. An agent emits a run bundle for each generation.
2. Mockup Studio discovers bundles in a project root and groups candidates by asset, with lineage between generations.
3. You compare candidates and annotate a region on one generation with a note, a severity and a status.
4. You export a review packet. The revise step turns it into the next run brief, with the regions to change and an instruction to leave everything else alone.

## Surfaces

- Studio: the artwork fills the window. The asset rail is a project/asset switcher in the header (Cmd+K) with a project overview behind it. Commenting is always on: click to drop a numbered pin or drag to draw a region. The draft stays visible while a compact composer opens beside it, with Fix, Keep and Blocker pills. Cmd+Enter saves the comment and you can drop the next pin immediately.
- Canvas controls: Space drag, middle-button drag or two-finger scroll pans. Pinch or Cmd+wheel zooms around the cursor. Boxes drag and resize with handles, and their numbered badges match the comment thread. Hold F for focus mode, which hides the comment drawer and version bar.
- Review drawer: a collapsible 320px thread with a whole-asset general note at the top, This generation and All filters, compact crop rows, and one sticky Send to agent action. The bottom version bar stays slim, hides preview files from the file tabs, and keeps Delete in the generation menu (or right-click).
- Compare with parent: one click opens the comparison. Side by side shares pan and zoom and accepts new comments on the after side; Curtain and Onion blend the images; Diff keeps the before image visible at low contrast under the changed pixels.
- Fix verification: when a new generation lists annotation ids in addresses, a verification bar walks through each open item with before and after crops. Press A to accept, R to reject with a follow-up note, or use the arrow keys to step.
- Non-image viewers: HTML mockups serve same-origin and run an element picker that records the CSS selector, tag, text, viewport and computed style with a screenshot crop. 3D models store raycasted world points and project pins every frame, and Show animates the camera back to the saved view.

## Quick start

```bash
cd tools/mockup-studio
npm install
npm run demo:emit
npm run dev
```

Open http://localhost:5173, enter the absolute path of `examples/demo-project`, and the demo assets appear.

For a production build:

```bash
npm run build
npm start -- examples/demo-project
```

Then open http://127.0.0.1:4517.

### Agent handoff

Send to agent writes the packet and one brief per generation with open annotations, then stores the submission under .mockup/submissions/. The studio offers a three-line copyable prompt that points at those files.

An agent can wait for the reviewer without copying anything by hand:

```bash
mockup wait <project> --asset <assetId> --json
```

mockup wait blocks until a submission newer than the command start appears and prints the packet, brief and annotation summary as JSON. mockup feedback <project> prints the latest submission. The server also exposes GET /api/feedback?assetId=... and long-polling GET /api/wait?assetId=...&since=...

## What it reviews

Raster and vector images, 3D models, UI mockups, type specimens and icon sets. Viewers sit behind a small plugin interface, so adding another visual type means adding a plugin and leaving the review core alone.

Compare opens on the current generation and its parent. Side by side shares pan and zoom; Curtain and Onion work on image generations; Diff highlights changed pixels over a dimmed before image.

## Run bundle at a glance

A run bundle is a folder with a manifest and the output files. Runs are immutable: the studio never edits a bundle. The one write it makes under runs is deleting a whole bundle when you explicitly delete a generation from the filmstrip or run `mockup prune`.

```json
{
  "schema": "mockup/run@1",
  "assetId": "hero-portrait",
  "assetType": "image",
  "generationId": "hero-003",
  "parentGeneration": "hero-002",
  "addresses": ["ann_01J8"],
  "prompt": "A lighthouse at dusk, painterly",
  "model": "image-model",
  "parameters": { "seed": 8123, "steps": 30 },
  "createdAt": "2026-12-14T09:30:00Z",
  "notes": "Round 2: warmer sky",
  "files": [
    { "path": "hero.png", "role": "primary", "mediaType": "image/png" },
    { "path": "thumb.png", "role": "preview", "mediaType": "image/png" }
  ]
}
```

The full contract is in [docs/run-bundle.md](docs/run-bundle.md).

## Structure

```
mockup-studio/
  docs/       protocol and design notes
  src/
    protocol/ shared schemas and types
    server/   local server: discovery, storage, crops, export
    cli/      the mockup command
    web/      the review app
    viewers/  viewer plugins and the registry
  examples/   sample projects for tests and demos
```

Each source folder has a README that states what it owns.

## Docs

- [PLAN.md](PLAN.md): phases, stack decisions, acceptance mapping and resolved decisions.
- [docs/run-bundle.md](docs/run-bundle.md): the run bundle contract.
- [docs/review-packet.md](docs/review-packet.md): annotations, statuses and the exported packet.
- [docs/viewer-plugins.md](docs/viewer-plugins.md): the viewer plugin interface.
- [docs/architecture.md](docs/architecture.md): processes, storage and the API sketch.
- [docs/design-direction.md](docs/design-direction.md): the locked visual direction, lifted from the FigCraft editor app taste canvas in taste/figcraft-app.
- [docs/anti-slop.md](docs/anti-slop.md): the permanent anti-slop bar every design must clear.
- [docs/onboarding.md](docs/onboarding.md): setup, first project and configuration.