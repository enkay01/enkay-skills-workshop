---
name: mockup-revise
description: Act on Mockup Studio review feedback. Use when the user pastes a "Revision brief" or review packet, points at a packet.json, instruction.md, summary.md or a .mockup/exports folder, or asks to address review annotations on a generation.
---

# Revise from a Mockup Studio review

A review packet is the user's annotations on one or more generations. Produce the next generation as a new run bundle that answers every open annotation and leaves everything else alone.

## Read the brief first

- The packet is `<project>/.mockup/exports/<reviewId>-<timestamp>/` with `packet.json`, `instruction.md`, `summary.md` and `crops/<annotationId>.png`.
- `instruction.md` is the checklist: every open annotation with its id, severity, note, generation, file and normalized region, plus the crop path.
- Open `packet.json` for exact rects and source sizes, and open the crops and the generation's source files before changing anything.
- Regions marked Keep are deliberate. Do not change them.

## Do the work

1. Set the parent to the annotated generation. Copy its source files and change only what the annotations ask for. If a note asks for a whole-block change ("remove the export row"), do that one thing and nothing else.
2. When annotations conflict, resolve them in the order listed and record the decision in `notes`.
3. Pick a fresh `generationId` (for example `<parentId>-rev` or the next `<assetId>-<n>`). Never overwrite the parent.
4. Emit `<project>/runs/<assetId>/<generationId>/` with the revised files, re-rendered previews (for UI: new screenshots at the same widths), and a manifest where:
   - `parentGeneration` is the annotated generation;
   - `addresses` lists every annotation id you handled;
   - `prompt`, `model` and `parameters` are copied from the parent;
   - `notes` says, in one line per annotation, what changed and where;
   - `files` lists role and media type for every file.
5. If the brief includes `next-run/manifest-<parent>.template.json`, copy it and keep its `generationId`, `parentGeneration` and `addresses`. Fill `files` and `notes`.
6. Validate with `mockup validate <project>`, then report per annotation what changed and give the link: `http://127.0.0.1:4517/#/asset/<assetId>/<generationId>`.

## Rules

- Never delete or edit the parent bundle, the review or the packet.
- Never "fix" unannotated regions, restyle the asset or regenerate from scratch unless the annotation asks for it.
- If an annotation is impossible or conflicts with another, say so and note it in `notes`; do not silently skip it.