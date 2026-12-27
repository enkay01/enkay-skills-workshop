# Modular Levels and Splat-as-Blueprint Pipeline

Playable levels need reliable colliders, clean lighting, steady frame rate, and fast layout iteration. Raw Gaussian splats or photogrammetry scans fail all four. Use walkthrough videos and splats as **3D tracing paper**, then assemble the playable level from a small modular kit.

## 1. Extract layout truth from walkthrough video or splat

1. From a real-world walkthrough video (or a quick Gaussian splat / photogrammetry scan of it), measure and record:
   - Playable corridor or room widths (e.g. `5.2 m` to `8.5 m`).
   - Ceiling height, pillar spacing (bay rhythm, e.g. every `6 m` or `8 m`), and sightline distances.
   - Landmark sequence along the route (entry, choke points, turns, exits).
2. If you already have a splat or rough photogrammetry mesh, import a decimated proxy into Blender/Unity on a non-exportable `REF_PROXY` layer scaled to real metres.
3. Mark `REF_PROXY` as reference-only. It must be hidden or deleted before final game export.

## 2. Design a small modular kit (10 to 15 pieces)

Instead of modeling one giant 200 m unique mesh, decompose the space into repeatable grid-snapped modules on a fixed grid (default: `1.0 m` or `2.0 m` horizontal grid, `0.5 m` vertical increments):

- **Structural shell (5 to 7 pieces):** floor bay tile, solid wall bay, window wall bay, corner/turn bay, structural pillar, ceiling panel/truss.
- **Gameplay dividers (3 to 5 pieces):** desk/counter module, barrier/stanchion run, doorway/gate frame, ramp/stairs.
- **Wayfinding and dressing (2 to 4 pieces):** overhead sign, floor decal strip, light fixture, seating cluster.

Rules for every kit piece:
- Pivot sits on a grid corner or bottom-center so pieces snap cleanly with zero gaps or z-fighting.
- Built-in simple box colliders live on the prefab/piece itself.
- Consistent texel density across all pieces (or shared trim sheet / palette materials) so pieces blend seamlessly and batch into minimal draw calls.

## 3. Blockout and greybox playtest FIRST

1. Snap the modular kit over the `REF_PROXY` layout to match the real space's rhythm and proportions.
2. Adjust corridor widths and choke points for actual gameplay feel (real-world spaces are often slightly too narrow or too wide for game camera FOV and movement speed).
3. Playtest the greybox in-engine at target camera height, FOV, and movement speed BEFORE detailing or lighting.

Stop for **Gate A (Silhouette and Layout)** using `references/gates.md`.

## 4. Dress, light, and optimize

1. Populate with approved props from `references/props-gauntlet.md` (instanced prefabs, never merged into architectural meshes).
2. Bake lighting / lightmaps (or set up the project's stylized flat/cel shader lighting) so the level does not rely on baked-in video shadows or noisy dynamic lights.
3. Verify GPU instancing / static batching and occlusion culling along long sightlines.

## 5. Where Gaussian splats ARE allowed

Use a lightweight Gaussian splat (or 360 panoramic skybox) **only** for unreachable exterior vistas outside windows or level boundaries (for example, an airport tarmac, distant skyline, or parked planes beyond glass) where:
- No player or NPC ever collides with it.
- It stays behind glass or atmospheric fog so lighting mismatches are hidden.
- Its memory footprint stays within the platform's VRAM budget (skip on low-end mobile if memory is tight).

Stop for **Gate D (In-Engine Read)** using `references/gates.md`.
