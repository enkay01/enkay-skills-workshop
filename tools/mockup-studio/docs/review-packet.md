# Review packet

A review is the reviewer's work on one asset across its generations. A packet is the portable form of that review.

## Review model

- Review: id, assetId, title, createdAt, updatedAt.
- Annotation: id, reviewId, assetId, generationId, file, anchor, note, severity, status, crop, createdAt, addressedByGeneration.
- Generation claim: the `addresses` array in a run manifest.

## Anchor

A 2D anchor is a rectangle normalized to the media content, not to the viewport:

```json
{
  "kind": "2d",
  "file": "hero.png",
  "rect": { "x": 0.18, "y": 0.24, "w": 0.31, "h": 0.12 },
  "sourceSize": { "width": 2048, "height": 2048 }
}
```

A 3D or other view-based anchor adds the view state that makes the crop reproducible:

```json
{
  "kind": "view",
  "file": "model.glb",
  "rect": { "x": 0.3, "y": 0.4, "w": 0.2, "h": 0.15 },
  "camera": { "position": [2.1, 1.4, 3.2], "target": [0, 0.5, 0], "fov": 45 },
  "canvas": { "width": 1200, "height": 800 }
}
```

### DOM anchor

UI mockups capture the real element beneath the pointer. The rect is normalized to the document scroll size, and the selector metadata travels with the packet so an agent can act on it without guessing from coordinates:

```json
{
  "kind": "dom",
  "file": "index.html",
  "rect": { "x": 0.12, "y": 0.3, "w": 0.2, "h": 0.08 },
  "selector": "button.primary",
  "tag": "button",
  "text": "Export",
  "viewport": { "width": 768, "height": 600 },
  "computed": { "display": "inline-flex", "position": "static" }
}
```

### Pin and 3D anchors

A 2D anchor may carry a `pin: { x, y }` point for click-placed comments; `rect` stays as a small crop region. A view anchor may carry `world: [x, y, z]` from a raycast hit on a 3D model, alongside the camera and canvas size.

### General note

`review.generalNote` holds whole-asset feedback with no drawn region. A packet with only a general note still includes the latest generation and produces a brief for it.

## Severity

| Value | Meaning |
| --- | --- |
| `blocker` | The asset cannot be used until this changes |
| `major` | Clearly wrong, should change |
| `minor` | Small fix, does not block use |

## Status

| Value | Meaning |
| --- | --- |
| `open` | Raised and not resolved |
| `accepted` | The reviewer accepted the change in a later generation |
| `rejected` | The reviewer decided not to change it, with a reason in `resolutionNote` |

A generation that lists an annotation in `addresses` is making a claim. The claim does not change the status by itself. The reviewer marks the annotation accepted or rejected after looking at the revision.

## Packet folder

```
packet/
  packet.json
  summary.md
  instruction.md
  crops/
    ann_01J9.png
```

## packet.json

```json
{
  "schema": "mockup/packet@1",
  "review": {
    "id": "rev_01J8",
    "assetId": "hero-portrait",
    "title": "Hero portrait, round 2",
    "createdAt": "2026-12-14T10:02:00Z",
    "updatedAt": "2026-12-14T10:20:00Z"
  },
  "project": { "name": "demo-project" },
  "generations": [
    {
      "generationId": "gen-002",
      "assetId": "hero-portrait",
      "assetType": "image",
      "parentGeneration": "gen-001",
      "addresses": [],
      "prompt": "A lighthouse at dusk, painterly",
      "model": "image-model",
      "parameters": { "seed": 8123 },
      "files": [
        { "path": "hero.png", "role": "primary", "mediaType": "image/png", "width": 2048, "height": 2048 }
      ],
      "relDir": "runs/hero-portrait/gen-002",
      "createdAt": "2026-12-14T09:20:00Z"
    }
  ],
  "annotations": [
    {
      "id": "ann_01J9",
      "assetId": "hero-portrait",
      "generationId": "gen-002",
      "file": "hero.png",
      "anchor": {
        "kind": "2d",
        "rect": { "x": 0.18, "y": 0.24, "w": 0.31, "h": 0.12 },
        "sourceSize": { "width": 2048, "height": 2048 }
      },
      "cropPath": "crops/ann_01J9.png",
      "note": "The sky is too cold and flat.",
      "severity": "major",
      "status": "open",
      "createdAt": "2026-12-14T10:05:00Z",
      "addressedByGeneration": null,
      "resolutionNote": null
    }
  ],
  "summaryPath": "summary.md",
  "instructionPath": "instruction.md"
}
```

Crop paths are relative to the packet folder.

## summary.md

```md
# Review: hero-portrait

Generation: gen-002
2 open annotations, 1 accepted

## Major: Sky is too cold

- Region: x=0.18, y=0.24, w=0.31, h=0.12 (normalized)
- Crop: crops/ann_01J9.png
- Note: The sky is too cold and flat.
```

## instruction.md

The instruction is written so an agent can run it directly:

```md
You are revising generation gen-002 of asset hero-portrait.

Inputs:
- Source files: runs/hero-portrait/gen-002/hero.png
- Review crops: packet/crops/
- Annotations: packet/packet.json

Address every annotation with status "open":

1. ann_01J9 (major): The sky is too cold and flat.
   Region: x=0.18, y=0.24, w=0.31, h=0.12. Crop: crops/ann_01J9.png

Rules:
- Change only the marked regions. Leave everything outside them unchanged.
- Do not restyle the asset unless an annotation asks for it.
- Keep the original prompt and parameters unless an annotation asks for a change.
- Emit a new run bundle with parentGeneration "gen-002" and addresses ["ann_01J9"].
```

## Revise step

`mockup revise packet/packet.json --out next-run/` writes:

```
next-run/
  brief.md
  manifest.template.json
```

`brief.md` is the instruction plus the original prompt, parameters and source paths. `manifest.template.json` is a run manifest with `assetId`, `assetType`, `parentGeneration` and `addresses` filled in, and `generationId` and `files` left for the agent to complete. The template is not named `manifest.json`, so discovery ignores it until the agent fills it in.
## Submission and waiting

`POST /api/reviews/:id/submit` writes the packet and one brief per generation with open annotations, then records a submission in `.mockup/submissions/<timestamp>-<reviewId>.json`. The submission contains the packet and brief paths, a short three-line prompt, the general note and every open annotation with its anchor metadata.

An agent can block on `mockup wait <project> --asset <id> --json`, or poll the running server with `GET /api/feedback` or `GET /api/wait`.
