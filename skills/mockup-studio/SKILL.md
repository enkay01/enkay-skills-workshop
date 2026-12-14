---
name: mockup-studio
description: Put visual work in Mockup Studio so the user can review it. Use whenever you generate, edit or restyle something visual (image, 3D model, UI mockup or its screenshot, type specimen, icon set) and the user will look at the result, and when the user asks to review, compare or annotate visual candidates.
---

# Mockup Studio

Mockup Studio is the user's local review studio for visual work. Do not paste a screenshot and move on: emit a run bundle, open the studio, and hand the user the link. They mark what is wrong on the asset; the studio turns that into the next brief you act on.

The studio is `tools/mockup-studio` in the enkay-skills-workshop repo. The CLI is `mockup`:

```bash
mockup <command> <project>   # when installed on PATH
node tools/mockup-studio/dist/cli.js <command> <project>   # from the repo root
npm --prefix tools/mockup-studio run build   # once, to create dist
```

## Emit a bundle

Every visual candidate gets its own bundle folder: `<project>/runs/<assetId>/<generationId>/`.

1. Choose the project root. Use the project the user named, or the nearest folder with `runs/` or `.mockup/`. Never invent one silently; ask if there is no obvious project.
2. Choose `assetId` (the thing that gets revised, for example `landing-hero`), `assetType` (`image`, `model3d`, `ui`, `type`, `icon-set`) and a unique `generationId` (`<assetId>-001`, `-002`, ...). Check with `mockup list <project>`.
3. Put the output files in the folder, then write `manifest.json`:

```json
{
  "schema": "mockup/run@1",
  "assetId": "landing-hero",
  "assetType": "image",
  "generationId": "landing-hero-002",
  "parentGeneration": "landing-hero-001",
  "addresses": [],
  "prompt": "What was asked for",
  "model": "model or tool that made it",
  "parameters": { "seed": 8123 },
  "createdAt": "2026-12-14T09:30:00Z",
  "notes": "One line on what changed",
  "files": [
    { "path": "hero.png", "role": "primary", "mediaType": "image/png", "width": 1440, "height": 900 }
  ]
}
```

4. Validate: `mockup validate <project>` must report no issues.
5. Open the studio if it is not running (`mockup serve <project> --port 4517` in the background) and give the user the link: `http://127.0.0.1:4517/#/asset/<assetId>/<generationId>`. Bundles appear on their own while it runs.

By asset type:

- Image: the PNG or SVG is `primary`. Add a 320x200 `thumb.png` with role `preview` for the rail and filmstrip.
- UI: the screenshot PNG is `primary` (that is what the user annotates) and the HTML is `source`. Copy referenced images into the bundle folder. Common widths are 1440, 1280 and 390.
- 3D: the `.glb` or `.gltf` is `primary`.
- Type: the font file. Icon set: the PNG or SVG.

## Rules

- One bundle per generation. Runs are immutable; a change is a new generation with `parentGeneration` set.
- `addresses` lists the annotation ids a generation answers. Leave it empty unless you are revising a review.
- File paths are relative to the bundle folder.
- Full contract: `tools/mockup-studio/docs/run-bundle.md`.