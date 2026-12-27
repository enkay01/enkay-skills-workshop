# Props and Gauntlet Pipeline

Never spend hours retopologising a weak first generation. Run a cheap gauntlet at the raw-mesh stage, pick one winner, and polish only that winner.

## 1. Gather real-world dimensions

Before generating anything, write down the exact bounding box (`width x depth x height` in metres) from the project's dimension source (e.g. `SimConfig.cs`) or real product specs. Every candidate is scaled to this box before comparison.

## 2. Run a Stage-1 Gauntlet (3 to 4 candidates)

1. List every distinct sub-part of the prop (for example, a luggage trolley: platform base, handle bar, front bumper, four wheels).
2. Generate `3` to `4` raw, un-textured candidates in parallel (or sequentially on one GPU target):
   - Vary prompt wording, reference angle, or seed across candidates (`cand_a`, `cand_b`, `cand_c`).
   - Optionally include one clean procedural/primitive blockout (`cand_d`) built in `baku` when the prop is mostly geometric (counters, signs, benches, suitcases).
   - Prefer `dust-9b` for multi-part non-humanoid props so sub-parts stay separable.
3. Import all candidates into one `baku` scene, scale each to the exact target bounding box, place them side by side with bottom-center at `z = 0`, and render one unified comparison sheet:
   - Front, side, 3/4, and top orthographic views in `workbench` clay plus `wireframe`.
4. Emit `review-gate.json` (`gate: "A_gauntlet"`) and **stop**.
5. User (or critic pass) selects **1 winner** and kills the rest. Never advance all candidates to retopology.

## 3. Clean, retopo, and build LODs (winner only)

1. Keep the raw winner as a hidden bake source (`<prop>_high`).
2. Fix geometry in `baku`:
   - Merge duplicate vertices, remove interior hidden faces, fix inverted normals, and close open non-manifold borders.
   - Separate moving sub-parts (e.g. wheels, doors, drawers) onto their own pivots if they animate.
   - Add crisp bevels on hard edges so silhouettes catch light cleanly without wasted density.
3. Produce three meshes per prop:
   - `LOD0`: primary game mesh within the project's prop budget (default: `800` to `4,000` tris for hero props, `200` to `1,200` tris for background props).
   - `LOD1`: `40%` to `50%` of `LOD0` tris, preserving outer silhouette.
   - `COL`: convex hull or 1 to 4 simple box/capsule primitives matching the gameplay footprint.
4. UV unwrap `LOD0` cleanly (single UV set, zero overlap unless deliberate), apply all transforms, and set origin to bottom-center (`0, 0, 0`).

Stop for **Gate B (Topology)** using `references/gates.md`.

## 4. Shade or texture (winner only)

- **Flat / Cel branch:** assign solid palette materials per part (`Roughness = 1.0`).
- **Stylized / PBR branch:**
  - Generate or extract one tileable/clean PBR material per distinct part (`ba texture extract --tileable --delight --pbr-out`) or project reference views (`ba texture project`).
  - Bake `normal` and `ao` from `<prop>_high` to `LOD0` with `ba bake.maps`.

## 5. Export and verify

1. Export `LOD0`, `LOD1`, and `COL` via `ba.export.glb`.
2. Confirm `ba.export.glb` Y-up bounds match the target real-world dimensions within `2%`.
3. Render the final turntable/contact sheet and emit `review-gate.json` (`gate: "D_in_engine"`).
