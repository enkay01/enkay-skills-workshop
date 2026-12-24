# Architecture

## Processes

- `mockup` CLI: validation, ingest, prune, export, revise and serve.
- Local server: project access, watching, storage, crops and exports.
- Web app: the review surface.

The CLI and the app share code through `src/protocol` and `src/server`.

## Data flow

1. An agent writes a run bundle under the project root.
2. The server scans the root and watches for changes.
3. The web app asks for assets and generations over HTTP and receives change events over SSE.
4. The reviewer comments directly on the canvas. The app writes annotations through the server into `.mockup/`.
5. Submit reads the review, copies the crops, writes a packet and a brief per generation, and stores a submission for a waiting agent.
7. Prune, from the filmstrip or the CLI, deletes a run bundle and the review artefacts that point at it.

```
agent -> run bundle -> server (scan, watch) -> web app (review) -> .mockup/ (annotations, crops)
                                              |
                                              +-> packet export -> revise -> next brief -> agent
```

## Storage

```
<project>/
  runs/                  run bundles, written by agents; deleted only by an explicit prune
  mockup.config.json      optional project settings
  .mockup/
    reviews/<review-id>.json
    crops/<review-id>/<annotation-id>.png
    exports/<review-id>-<timestamp>/
    submissions/<timestamp>-<review-id>.json
```

## HTTP API sketch

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Server status |
| POST | `/api/project` | Open a project root |
| GET | `/api/project` | Current project and config |
| GET | `/api/assets` | Assets with their generations |
| DELETE | `/api/assets/:assetId/generations/:generationId` | Delete a run bundle and the annotations, crops and packets that point at it. `?cascade=1` deletes later generations too, and a generation with descendants is refused with 409 without it |
| GET | `/files/:generationId/*` | A run file, read-only, with relative assets for HTML mockups |
| GET | `/api/events` | SSE stream of bundle and review changes |
| GET | `/api/reviews` | Reviews in the project, optionally filtered by `assetId` |
| POST | `/api/reviews` | Create a review, or return the existing one for an asset |
| GET | `/api/reviews/:id` | Review with annotations |
| PATCH | `/api/reviews/:id` | Rename a review or set its general note |
| POST | `/api/reviews/:id/annotations` | Add an annotation, and crop the source for 2D files |
| PATCH | `/api/reviews/:id/annotations/:annotationId` | Change note, severity, kind, status or anchor |
| POST | `/api/reviews/:id/annotations/:annotationId/crop` | Store a client-captured crop |
| GET | `/api/crops/:reviewId/:annotationId` | Serve a stored crop |
| POST | `/api/reviews/:id/export` | Write a packet |
| POST | `/api/reviews/:id/revise` | Write a packet and the next-run brief |
| POST | `/api/reviews/:id/submit` | Write the packet and all briefs, then store a submission for waiting agents |
| GET | `/api/feedback` | Latest submission, optionally filtered by `assetId` |
| GET | `/api/wait` | Long-poll for a submission newer than `since` |
| GET | `/api/inspector.js` | DOM picker script injected into HTML mockup previews |

## Boundaries

- `protocol` has no Node, React or three imports.
- `server` does not import from `web` or `viewers`.
- `web` does not touch the filesystem directly.
- `viewers` depends on protocol types only.

## Security

- Local only. The server binds to `127.0.0.1` by default.
- Served files must resolve inside the opened project root.
- Run bundles are untrusted input. Validate the manifest and reject path escapes.
- Prune only deletes bundle directories that resolve inside the project root, never the project root itself.
- HTML mockups render in a sandboxed iframe.
- No telemetry.