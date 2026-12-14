---
name: mockup-prune
description: Delete old Mockup Studio generations. Use when the user is happy with a generation and earlier ones can go, or asks to delete, prune, clean up or thin out generations in a project reviewed with Mockup Studio.
---

# Prune Mockup Studio generations

Pruning removes a run bundle and everything that points at it: annotations on it and their crops, links from surviving annotations to it, and exported packets that name it. Later generations built on it go too. Dry run first.

## Steps

1. Show what exists: `mockup list <project>`.
2. Dry run:
   ```bash
   mockup prune <project> <generationId...> --cascade --dry-run
   mockup prune <project> --asset <assetId> --keep 2 --dry-run
   ```
   `--keep` keeps the newest N generations of one asset and prunes the rest.
3. Read the report to the user: ids, annotations, crops, packets, bytes. Delete once they confirm, or immediately if they already named the ids.
   ```bash
   mockup prune <project> <generationId...> --cascade
   ```
4. Confirm with `mockup list <project>`.

## Rules

- `--cascade` is what allows deleting a generation that later generations were built on. Without it the command refuses, on purpose. Do not work around that by editing manifests.
- Never prune the generation under review, or one with a Keep annotation, unless the user named it explicitly.
- `--keep-exports` leaves stale exported packets in place. `--json` prints the report as JSON.
- CLI location: `mockup` when installed, otherwise `node tools/mockup-studio/dist/cli.js` from the repo root.