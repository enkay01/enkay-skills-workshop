# Run bundle contract

Version: `mockup/run@1` (draft)

A run bundle is the unit an agent or pipeline emits for one generation of one asset. It is a folder with a manifest and the output files. The studio treats every bundle as read-only.

## Layout

```
<project>/
  runs/
    hero-portrait/
      gen-001/
        manifest.json
        hero.png
        thumb.png
      gen-002/
        manifest.json
        hero.png
```

The folder layout is a convention for humans. Discovery does not depend on it: any directory under the project root with a valid `manifest.json` is a bundle.

## Manifest

| Field | Required | Type | Notes |
| --- | --- | --- | --- |
| `schema` | yes | string | `mockup/run@1` |
| `assetId` | yes | string | Stable across generations of the same asset |
| `assetType` | yes | string | `image`, `vector`, `model3d`, `ui`, `type`, `icon-set` or a custom string |
| `generationId` | yes | string | Unique within the project |
| `parentGeneration` | no | string or null | The generation this one was made from |
| `addresses` | no | string[] | Annotation ids this generation claims to address |
| `prompt` | no | string | The prompt or brief used |
| `model` | no | string | Model or tool name |
| `parameters` | no | object | Free-form model settings such as seed, steps or guidance |
| `createdAt` | yes | string | ISO 8601 timestamp |
| `notes` | no | string | Human notes for this generation |
| `viewer` | no | string | Viewer plugin id override |
| `files` | yes | FileEntry[] | At least one entry |

### File entry

| Field | Required | Type | Notes |
| --- | --- | --- | --- |
| `path` | yes | string | Relative path inside the bundle |
| `role` | yes | string | `primary`, `preview`, `source`, `metadata`, `font`, `icon` or a custom string |
| `mediaType` | yes | string | MIME type |
| `width` | no | number | For images and canvases |
| `height` | no | number | For images and canvases |
| `label` | no | string | Display name |

## Rules

- `generationId` is unique in the project. `assetId` groups generations.
- `parentGeneration` must name an existing generation, or be null or absent for a first run.
- `addresses` ids should exist in a review. Unknown ids are reported as warnings, not hard errors, so a bundle can arrive before the review is exported.
- Every file path is relative, stays inside the bundle folder, and exists.
- A bundle is written once. Writers must not modify it after writing. Readers must not write to it. If a generation needs a fix, emit a new generation with a new id and a parent.
- Unknown top-level fields are ignored for forward compatibility. `parameters` is free-form.

## Discovery

The server scans the project root for `manifest.json`, skipping `.git`, `node_modules`, `.mockup` and any pattern in `mockup.config.json`. A manifest with another `schema` is ignored. An invalid bundle is reported with its errors and does not stop the rest from loading.

When `runsRoots` is set in the config, only those folders are scanned.

## Validation errors

Each error has `path`, `code` and `message`.

| Code | Meaning |
| --- | --- |
| `bad_schema` | Missing or unsupported `schema` |
| `missing_field` | A required field is absent or empty |
| `duplicate_generation` | `generationId` is used by another bundle |
| `unknown_parent` | `parentGeneration` does not exist |
| `missing_file` | A listed file does not exist |
| `path_escape` | A file path leaves the bundle folder |
| `bad_timestamp` | `createdAt` is not a valid ISO timestamp |

## Asset types

| Type | Default viewer | Common primary media types |
| --- | --- | --- |
| `image` | Raster | `image/png`, `image/jpeg`, `image/webp`, `image/avif`, `image/gif` |
| `vector` | Raster, rendered as SVG | `image/svg+xml` |
| `model3d` | 3D | `model/gltf-binary`, `model/gltf+json` |
| `ui` | UI mockup | `image/png`, `image/jpeg`, `image/webp`, `text/html` |
| `type` | Type specimen | `font/ttf`, `font/otf`, `font/woff2` |
| `icon-set` | Icon set | `image/svg+xml`, `image/png` |

A custom type falls back to the file viewer until a plugin claims it.

## Example

```json
{
  "schema": "mockup/run@1",
  "assetId": "hero-portrait",
  "assetType": "image",
  "generationId": "gen-002",
  "parentGeneration": "gen-001",
  "addresses": ["ann_01J9"],
  "prompt": "A lighthouse at dusk, painterly",
  "model": "image-model",
  "parameters": { "seed": 8123, "steps": 30, "guidance": 6.5 },
  "createdAt": "2026-12-14T09:30:00Z",
  "notes": "Round 2: warmer sky, softer horizon",
  "files": [
    { "path": "hero.png", "role": "primary", "mediaType": "image/png", "width": 2048, "height": 2048 },
    { "path": "thumb.png", "role": "preview", "mediaType": "image/png", "width": 512, "height": 512 }
  ]
}
```

## Versioning

The `schema` field carries the contract version. Additive optional fields keep the same major version. A breaking change bumps to `mockup/run@2`.