# Character Pipeline

Follow these steps in order. Do not advance past a review gate until it passes.

## 1. Build or reuse ONE unclothed base mannequin

Never generate a new full-body topology and rig for every character variant.

1. Gather target height and proportions from the project's dimension source (default human baseline: `1.72 m` tall, 45-degree A-pose, feet flat at `z = 0`, facing `-Y` in Blender / `+Z` on GLB export).
2. If the project does not yet have a clean base mannequin, generate an unclothed/form-fitting base silhouette with `trellis-2` (or block out procedurally in `baku`), then retopologise it to clean quad loops around shoulders, elbows, hips, knees, and neck.
3. Rig this base mannequin ONCE using the project's skeleton contract (for example, a 21-deform-bone humanoid rig plus root and IK controls).
4. Verify deformation through 7 extreme poses (T-pose, high reach, deep squat, lunge, torso twist, head tilt, arm cross). Fix weight painting here once so every downstream character inherits clean deformation.

## 2. Create garment, hair, and accessory shells separately

1. Generate or model each clothing piece (jacket, skirt, trousers, shoes) and hair volume as its own mesh object, never fused into the body skin.
2. Fit each shell over the A-pose base mannequin in `baku`. Leave a small positive offset (`2 mm` to `5 mm`) where fabric clears skin; check with `ba.spatial.clearance` so nothing starts pre-clipped.
3. Transfer skin weights from the rigged base mannequin (`LOD0`) to each garment/hair shell using Blender's `DATA_TRANSFER` modifier (nearest face interpolated / vertex groups) or rigid parent bone for stiff props (hats, glasses, backpacks).
4. Normalize and prune vertex weights to at most `4` bone influences per vertex (mandatory for Unity/Unreal/mobile GPU skinning).

Stop for **Gate A (Silhouette)** using `references/gates.md`.

## 3. Retopology, normals, and UVs (always BEFORE texturing)

1. Keep a hidden copy of any high-res source mesh (`*_high`) for baking.
2. Clean the working mesh in `baku`:
   - Merge vertices by distance (`0.0005 m`).
   - Delete interior/hidden faces under opaque clothing.
   - Recalculate normals outside; eliminate any hard center-line mirror seam across the face or torso.
   - Check triangle count against the tier budget in `references/gates.md`.
3. UV unwrap cleanly with zero overlapping islands (unless deliberately mirrored on symmetric non-hero parts) and consistent texel density.
4. Apply all transforms (`Location = 0`, `Rotation = 0`, `Scale = 1`) and place the object origin at bottom-center (`0, 0, 0`).

Stop for **Gate B (Topology)** using `references/gates.md`.

## 4. Shading and texturing (branch by art direction)

- **Flat / Cel branch:** assign solid palette materials or vertex/attribute fills (`Roughness = 1.0`, zero specular). Skip normal and roughness maps.
- **Stylized / PBR branch:**
  - For unique organic or detailed garments: project multi-view concept renders onto the clean UVs with `ba texture project model.glb --material <Mat> --views cameras.json --delight --pbr-out <dir>`.
  - For repeating fabrics (denim, wool, leather, knit): extract a tileable PBR set with `ba texture extract <ref.png> --tileable --delight --pbr-out <dir>` and assign per material slot.
  - Bake high-to-low normal and AO maps with `ba bake.maps --low <Low> --high <High> --directory maps --maps '["normal","ao"]'`.

## 5. Cloth and hair physics routing

- **Crowd / VAT characters:** zero runtime physics. Weight skirt hems to upper legs (blended smoothly across the midline) and hair to head/neck, or pre-bake subtle motion in Blender (`ba bake.physics --kind CLOTH`) before baking the animation into VAT.
- **Hero / close-up characters:** add lightweight secondary bones to hair tails, ribbons, or coat hems and drive them in-engine with spring-bone chains (Magica Cloth 2, VRM SpringBone, or KawaiiPhysics). Do not use real-time vertex cloth simulation on decimated meshes.

## 6. Animation on the shared rig

1. **Standard locomotion (idle, walk, run, sidestep, turn):** retarget clean mocap (Mixamo or local library) or pose directly with IK controls. Do not burn time fighting video-model drift on a basic walk cycle.
2. **Bespoke or stylized reactions:**
   - Generate start, mid, and end keyframes with `ideogram-4-6-dev`.
   - Generate a short reference clip with `ltx-2-5` (or user-provided video).
   - Extract 3D motion with `gem-x` (`POST /v1/video/pose`).
   - Verify tracked joints overlaid on the source frames before retargeting onto the shared rig.
   - Lock stance feet to `z = 0` to eliminate foot sliding and check limb/garment intersections with `ba.spatial.clearance`.

Stop for **Gate C (Rig and Motion)** using `references/gates.md`.

## 7. Export and optional VAT bake

1. Export with `await ba.export.glb({path: "<asset>.glb", objects: [...]})` and record the returned triangle count, vertex count, defects, and Y-up bounds.
2. If the project uses Vertex Animation Textures (VAT) for instanced crowds, bake the VAT against the **final exported GLB vertex count** (GLB export splits vertices along UV/hard-normal seams, so never bake VAT against the un-exported `.blend` vertex count).

Stop for **Gate D (In-Engine Read)** using `references/gates.md`.
