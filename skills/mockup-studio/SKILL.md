---
name: mockup-studio
description: Emit run bundles for Mockup Studio and act on its review packets. Use when producing visual candidates for human review (images, 3D, UI mockups, type, icons) or when a packet asks for the next generation.
---

# Mockup Studio

Mockup Studio is a local review studio in `tools/mockup-studio` of the enkay-skills-workshop repo. It reads immutable run bundles, shows candidates in a contact sheet, and exports review packets that an agent can act on.

## Emit a run bundle

A run bundle is a folder with `manifest.json` and the output files.

```json
{
  "schema": "mockup/run@1",
  "assetId": "hero-portrait",
  "assetType": "image",
  "generationId": "hero-002",
  "parentGeneration": "hero-001",
  "addresses": [],
  "prompt": "A lighthouse at dusk, painterly",
  "model": "image-model",
  "parameters": { "seed": 8123 },
  "createdAt": "2026-12-14T09:30:00Z",
  "notes": "Round 2",
  "files": [{ "path": "hero.png", "role": "primary", "mediaType": "image/png", "width": 2048, "height": 2048 }]
}
```

Rules:

- `generationId` is unique in the project. Use `<asset>-<round>`, for example `hero-001`.
- `assetId` groups generations of the same asset.
- `parentGeneration` points at the generation this one came from.
- `addresses` lists annotation ids when this generation answers a review.
- Runs are immutable. Emit a new generation instead of editing one.
- File paths are relative to the bundle folder.

## HTML UI mockups

Write `index.html` and a screenshot such as `mockup.png`. List the PNG as `primary` and the HTML as `source`. The studio reviews the PNG with the full annotation and crop path, and previews the HTML in a sandboxed iframe. Without a screenshot the preview still works, but region crops may miss the iframe content.

Take the screenshot with whatever browser or screenshot tool is available. Common widths are 390, 768 and 1280.

## Act on a review packet

A packet contains `packet.json`, `summary.md`, `instruction.md` and `crops/`. Read `instruction.md` first. It names each open annotation with its generation, region, crop and note.

To revise:

1. Run `mockup revise <packet.json> --out next-run`, or use "Write next brief" in the studio.
2. Follow `next-run/brief.md`.
3. Change only the marked regions. Leave everything else unchanged.
4. Emit a new bundle with `parentGeneration` set to the annotated generation and `addresses` listing the annotation ids.
5. Fill the `files` array in `manifest.template.json`.

## CLI

```bash
mockup validate <project>
mockup list <project>
mockup ingest <bundle> --into <project>
mockup export <project> --review <id> --out <dir>
mockup revise <packet.json> --out <dir>
mockup serve <project>
```