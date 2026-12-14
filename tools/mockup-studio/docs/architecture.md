# Architecture

## Processes

- `mockup` CLI: validation, ingest, export, revise and serve.
- Local server: project access, watching, storage, crops and exports.
- Web app: the review surface.

The CLI and the app share code through `src/protocol` and `src/server`.

## Data flow

1. An agent writes a run bundle under the project root.
2. The server scans the root and watches for changes.
3. The web app asks for assets and generations over HTTP and receives change events over SSE.
4. The reviewer annotates. The app writes annotations through the server into `.mockup/`.
5. Export reads the review, copies the crops and writes a packet.
6. Revise reads the packet and writes a brief plus a manifest template.

```
agent -> run bundle -> server (scan, watch) -> web app (review) -> .mockup/ (annotations, crops)
                                              |
                                              +-> packet export -> revise -> next brief -> agent
```

## Storage

```
<project>/
  runs/                  run bundles, written by agents, read-only to the studio
  mockup.config.json      optional project settings
  .mockup/
    reviews/<review-id>.json
    crops/<review-id>/<annotation-id>.png
    exports/<review-id>-<timestamp>/
```

## HTTP API sketch

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Server status |
| POST | `/api/project` | Open a project root |
| GET | `/api/project` | Current project and config |
| GET | `/api/assets` | Assets with their generations |
| GET | `/files/:generationId/*` | A run file, read-only, with relative assets for HTML mockups |
| GET | `/api/events` | SSE stream of bundle and review changes |
| GET | `/api/reviews` | Reviews in the project, optionally filtered by `assetId` |
| POST | `/api/reviews` | Create a review, or return the existing one for an asset |
| GET | `/api/reviews/:id` | Review with annotations |
| PATCH | `/api/reviews/:id` | Rename a review |
| POST | `/api/reviews/:id/annotations` | Add an annotation, and crop the source for 2D files |
| PATCH | `/api/reviews/:id/annotations/:annotationId` | Change note, severity or status |
| POST | `/api/reviews/:id/annotations/:annotationId/crop` | Store a client-captured crop |
| GET | `/api/crops/:reviewId/:annotationId` | Serve a stored crop |
| POST | `/api/reviews/:id/export` | Write a packet |
| POST | `/api/reviews/:id/revise` | Write a packet and the next-run brief |

## Boundaries

- `protocol` has no Node, React or three imports.
- `server` does not import from `web` or `viewers`.
- `web` does not touch the filesystem directly.
- `viewers` depends on protocol types only.

## Security

- Local only. The server binds to `127.0.0.1` by default.
- Served files must resolve inside the opened project root.
- Run bundles are untrusted input. Validate the manifest and reject path escapes.
- HTML mockups render in a sandboxed iframe.
- No telemetry.