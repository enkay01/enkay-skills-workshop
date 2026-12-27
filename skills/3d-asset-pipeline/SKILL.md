---
name: 3d-asset-pipeline
description: End-to-end, art-direction-agnostic 3D game asset pipeline for characters, props, gauntlets, and modular levels. Covers multi-part generation through llm-serve, headless Blender cleanup/retopo/UV/baking via Baku (ba CLI), shared-rig animation, cloth/hair physics routing, walkthrough-to-modular level assembly, and structured review-gate outputs. Use when creating, fixing, rigging, animating, or planning 3D game assets or environments.
---

# 3D Asset Pipeline

A repeatable, style-agnostic workflow for turning concept art or real-world references into clean, game-ready 3D assets. Project rules always override defaults: read the repo's `STYLE_CONTRACT.md`, dimension source (e.g. `SimConfig.cs`), and `rig_contract.json` first if they exist.

## Step 0: Pick your track and branches

Before generating anything, declare one track and three branches for the current asset.

### Track router

| Asset kind | Reference to read and follow |
| --- | --- |
| Humanoid or creature character | `references/characters.md` |
| Prop, vehicle, or furniture (single or gauntlet) | `references/props-gauntlet.md` |
| Playable level or environment from video/splat | `references/levels-modular.md` |
| All tracks (mandatory pass/fail checks and review JSON) | `references/gates.md` |

### Branch matrix (art-direction agnostic)

| Dimension | Option A (Lightweight / Mobile / Stylized) | Option B (Hero / PBR / Detailed) |
| --- | --- | --- |
| Shading | Flat solid fill or two-tone cel (`Roughness = 1.0`, no normal map needed). | Clean UVs first, then `ba texture project` (multi-view delight + PBR) or tileable PBR per material slot (`ba texture extract --tileable --delight --pbr-out`). |
| Cloth and hair physics | Zero runtime physics. Weight shells to body bones, or bake subtle motion into VAT/clips in Blender (`ba bake.physics --kind CLOTH`). | Bone-based spring chains in-engine (Magica Cloth 2, VRM SpringBone, KawaiiPhysics) on hair tails and coat hems. Never run real-time vertex cloth sim on crowds or raw AI meshes. |
| Animation source | Shared base rig + standard mocap or IK (Mixamo, Motion Studio) for locomotion (idle, walk, run, turn). | Keyframe video (`ltx-2-5` or user-supplied clip) -> 3D pose recovery (`gem-x` on `llm-serve`) -> retarget onto shared rig. Reserve for bespoke moves unavailable in mocap. |

## Default tool stack

Override any tool when the target repo specifies a replacement:

- GPU generation (`llm-serve`): `trellis-2` for unclothed humanoid base forms, `dust-9b` for un-textured multi-part props, `ideogram-4-6-dev` for reference views/keyframes/flat textures, `ltx-2-5` for reference motion video (32 GB+ VRAM), `gem-x` for world-grounded 3D pose extraction.
- Blender execution: `baku` (`ba` CLI driving headless Blender 5.3 in Psychoscript). Plain headless Blender is the fallback if `ba` is unavailable.
- Review handoff: emit contact sheets and `review-gate.json` per `references/gates.md` so any external review application can display candidates, wireframes, and metrics.

## Hard rules (never violate)

1. Never pass a fully clothed, long-haired character into image-to-3D and try to rig or decimate the fused result. Always separate the unclothed base mannequin from garment and hair shells.
2. Never generate a UV texture image before the final mesh is retopologised and UV-unwrapped.
3. Never draw translucent bone overlays on 2D images to invent a new rig per character. Build one shared skeleton contract and transfer weights to every variant.
4. Never ship a raw Gaussian splat as playable level geometry. Use it only as a ghost scale/layout proxy, or as an unreachable exterior backdrop with zero collision.
5. Never polish a single broken AI mesh for hours. Run a gauntlet (3 to 4 cheap raw candidates) and kill losers at Gate A before retopology.
6. Stop at every review gate (`Gate A` Silhouette, `Gate B` Topology, `Gate C` Rig/Motion, `Gate D` In-Engine Read). Write `review-gate.json` and wait for approval before advancing.
