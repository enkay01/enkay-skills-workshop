# Mockup Studio

Mockup Studio is a local app for reviewing visual assets that agents generate. It shows every candidate in a contact sheet, lets you mark exactly what is wrong on one candidate, and turns that review into the brief for the next generation run.

The loop:

1. An agent emits a run bundle for each generation.
2. Mockup Studio discovers bundles in a project root and groups candidates by asset, with lineage between generations.
3. You compare candidates and annotate a region on one generation with a note, a severity and a status.
4. You export a review packet. The revise step turns it into the next run brief, with the regions to change and an instruction to leave everything else alone.

## Surfaces

- Studio: a persistent asset rail, the stage for one generation, a filmstrip of generations, and the review inspector. Annotate is one click and creates the review if the asset has none. Each filmstrip frame can be deleted, with a confirmation that names what else goes with it: later generations built on it, its annotations and crops, and stale exported packets.
- Solo view: a full-size page for one generation with a floating generation switcher (arrow keys work) and a collapsible review drawer. Its URL is shareable, for example `#/solo/landing-mock/ui-001`.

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

The full loop runs against a temporary project with:

```bash
npm run demo:accept
```

## What it reviews

Raster and vector images, 3D models, UI mockups, type specimens and icon sets. Viewers sit behind a small plugin interface, so adding another visual type means adding a plugin and leaving the review core alone.

Compare shows any number of generations side by side. Diff is a pixel diff between two image generations. Other visual types compare side by side.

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
- [docs/design-direction.md](docs/design-direction.md): the locked visual direction, folded from the Harbor direction.
- [docs/anti-slop.md](docs/anti-slop.md): the permanent anti-slop bar every design must clear.
- [docs/onboarding.md](docs/onboarding.md): setup, first project and configuration.