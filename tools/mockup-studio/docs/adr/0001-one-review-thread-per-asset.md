# One review thread per asset

A review is scoped to an asset, not to a single generation or a single round. The annotation lifecycle needs history across revisions: an annotation raised on round 3 stays open while a revision is generated, and the reviewer later marks it accepted or rejected. Starting a new review each round would either duplicate annotations or drop the history that makes acceptance meaningful. When a round needs a clean handoff, the packet is scoped instead, because the instruction only includes open annotations.

## Considered options

- Per-round reviews: simpler for one sitting, but the same region would be annotated twice and the old status would be lost.
- Per-generation reviews: same problem, one level finer.