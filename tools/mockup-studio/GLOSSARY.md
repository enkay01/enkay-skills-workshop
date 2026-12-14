# Mockup Studio

A local studio for reviewing visual assets that agents generate. This context covers the review loop, the run bundle protocol, and the feedback artifacts exchanged between a reviewer and an agent.

## Review objects

**Project**:
A root folder that contains run bundles and a `.mockup/` review store.
_Avoid_: workspace, repo

**Asset**:
Any individual piece of content or digital resource used to build a game or other product, such as a texture, model, icon, font or UI screen. Generations belong to an asset.
_Avoid_: item, artifact

**Asset type**:
The visual kind of an asset: `image`, `vector`, `model3d`, `ui`, `type`, `icon-set`, or a custom string. It decides which viewer renders the asset.
_Avoid_: category, format

**Mockup**:
Any visual candidate presented for review, such as a full UI, a logo, an icon or a 3D model. Every asset type counts.
_Avoid_: treating mockup as a UI-only term

**Generation**:
One emitted candidate for an asset: a manifest, its files, and an id. A generation can name a parent and can claim annotations.
_Avoid_: version, iteration, run

**Run bundle**:
The on-disk form of one generation: a folder with `manifest.json` and the output files. The studio never writes into it.
_Avoid_: run, generation folder

**Manifest**:
The `manifest.json` that declares one generation's asset, id, lineage, parameters and files.
_Avoid_: metadata, descriptor

## Lineage

**Lineage**:
The connections between generations through `parentGeneration`.
_Avoid_: history, tree

**Parent generation**:
The generation a generation was made from.
_Avoid_: base, source

**Round**:
The depth of a generation in its lineage, starting at 1. It is derived, not an identifier; two branches can both be round 3.
_Avoid_: version, iteration

**Revision**:
A generation that addresses at least one annotation. It normally names the annotated generation as its parent.
_Avoid_: fix, retry

## Review

**Review**:
The stored collection of annotations for one asset. It persists across generations and is exported as a packet.
_Avoid_: session, pass

**Annotation**:
A note attached to a region of one generation file, with a severity and a status.
_Avoid_: comment, mark, note

**Annotation kind**:
Whether an annotation flags a problem (`issue`) or a region to preserve (`keep`).
_Avoid_: type, sentiment

**Region**:
The normalized rectangle an annotation highlights, expressed in the media's own space so it survives resolution and viewport changes.
_Avoid_: box, area

**Anchor**:
The region plus the view state, such as a camera pose, needed to reproduce it. Every annotation has an anchor.
_Avoid_: coordinate, position

**Crop**:
The localized image of an annotation's region plus surrounding context, stored with the review.
_Avoid_: thumbnail, preview

**Preview**:
The image a contact sheet or generation card shows for an asset, usually the file with role `preview`.
_Avoid_: thumbnail, crop

**Severity**:
How much an issue annotation matters: `blocker`, `major` or `minor`.
_Avoid_: priority, level

**Status**:
Where an annotation stands: `open`, `accepted` or `rejected`. Only the reviewer changes it.
_Avoid_: state, resolved

**Addresses**:
A generation addresses an annotation when it is emitted in response to it. Addressing is intent; it does not change the annotation's status.
_Avoid_: claim, fix, resolve

## Feedback artifacts

**Packet**:
The portable export of a review: `packet.json`, `summary.md`, `instruction.md` and `crops/`.
_Avoid_: export, report

**Instruction**:
The agent-facing text in a packet that lists the open annotations, their regions and the rules for the next generation.
_Avoid_: prompt, brief

**Prompt**:
The text a model or tool was originally given to produce a generation.
_Avoid_: instruction

**Brief**:
The output of the revise step: a Markdown brief plus a manifest template for the next generation.
_Avoid_: instruction, next prompt

## Surfaces

**Studio**:
The main surface: the asset rail, the workspace and the solo view.
_Avoid_: dashboard, gallery

**Workspace**:
The per-asset surface inside the studio, pairing the stage and filmstrip with the review inspector.
_Avoid_: detail page, asset page

**Stage**:
The area that shows one generation file at full size.
_Avoid_: canvas, viewport

**Filmstrip**:
The row of generations under the stage.
_Avoid_: timeline, carousel

**Solo view**:
The full-size surface for one generation with a generation switcher.
_Avoid_: focus mode, mockup page

**Viewer**:
A plugin that renders one visual type in a surface.
_Avoid_: renderer, display

**Prune**:
Deleting a run bundle and the annotations, crops and exported packets that point at it. Refused for a generation with later generations unless the delete cascades.
_Avoid_: remove, cleanup, garbage collect
