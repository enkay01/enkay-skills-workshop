# Onboarding

## Requirements

- Node.js 20 or newer with npm.
- A project folder that contains run bundles, or a bundle you want to ingest.
- macOS, Linux or Windows. Paths are handled by Node, and the native dependencies (sharp, chokidar) ship prebuilt binaries.

## Install

```bash
cd tools/mockup-studio
npm install
npm run build
npm link
```

`npm link` makes the `mockup` command available. Without it, use `npx tsx src/cli/index.ts` instead.

For development, `npm run dev` starts the API on port 4517 and the Vite app on port 5173 at the same time.

## First project

The repo ships a demo project:

```bash
npm run demo:emit
npm run dev
```

Open http://localhost:5173 and enter the absolute path of `examples/demo-project`.

To serve the built app and a project together:

```bash
npm run build
npm start -- examples/demo-project
```

Then open http://127.0.0.1:4517.

## CLI

```bash
mockup serve [project] [--port 4517] [--host 127.0.0.1] [--open]
mockup validate <project-or-bundle>
mockup list <project>
mockup ingest <bundle-or-project> --into <project> [--dry-run]
mockup prune <project> <generation...> [--cascade] [--dry-run]
mockup prune <project> --asset <assetId> --keep <n> [--cascade] [--dry-run]
mockup export <project> --review <id> [--out <dir>]
mockup revise <packet.json> --out <dir>
```

`serve`, `validate` and `list` accept a project root. `validate` also accepts one bundle. `ingest` copies every bundle it finds under the source into the target project's runs root.

## Configuration

`mockup.config.json` at the project root, all fields optional:

```json
{
  "runsRoots": ["runs"],
  "ignore": ["tmp", "dist"],
  "server": { "port": 4517, "host": "127.0.0.1" }
}
```

Without `runsRoots`, the whole project root is scanned, with the default ignores. `ignore` entries are names or project-relative paths.

Review data is written to `.mockup/` inside the project:

```
.mockup/
  reviews/<review-id>.json
  crops/<review-id>/<annotation-id>.png
  exports/<review-id>-<timestamp>/
```

## Troubleshooting

- Port in use: `mockup serve <project> --port 4518`, or change the Vite proxy in `vite.config.ts` if you use `npm run dev`.
- Bundle not found: check that `manifest.json` has `schema: mockup/run@1`, then run `mockup validate`.
- Duplicate generation: `generationId` is unique across the whole project, not just within an asset.
- Crop missing: the viewer could not capture the region. HTML iframe content is the common case. Emit a screenshot file and review that.

## Portability

No machine-specific paths are stored in the project. Review data stays under `.mockup/` inside the project it belongs to, so a project can move between machines with its runs and reviews intact.