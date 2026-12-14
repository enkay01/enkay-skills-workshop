# cli

The `mockup` command. A thin wrapper over `protocol` and `server` for validate, list, ingest, prune, export, revise and serve.

Rules:
- Human output by default, machine-readable output with `--json`.
- No review logic of its own.
- `prune` is the only command that deletes run bundles. It refuses to orphan later generations unless `--cascade` is passed, and it cleans the annotations, crops and exported packets that point at a removed generation.