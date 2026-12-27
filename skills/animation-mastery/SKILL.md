---
name: animation-mastery
description: "High-fidelity 3D character and animation workflow built on three separate budgets: identity from prepared references and multi-stage generation, deformation from clean topology, textures, rig, hair and cloth helpers, and motion from mocap or text-to-motion with proxy blockouts only where needed. Use for AI character generation and refinement (VecShape, Direct3D-V3, TRELLIS.2, Pixal3D, Hunyuan3D, HairDeck), retopology and colour preservation, rigging, skirt and hair secondary motion, camera matching, animation transfer and validation across Blender/Baku, ComfyUI/MLX, VRM/glTF, three.js, Unity and Unreal."
---

# Animation Mastery

Character quality comes from three budgets that fail separately:

- **Identity:** silhouette, face, hands, hair, clothing detail and surface texture. This is won before animation, from prepared reference inputs, a multi-stage generator and proper surface recovery.
- **Deformation:** topology, UVs, skin weights, face shapes, hair cards, skirt and cape helpers, and colliders. A rigger only moves the geometry it is given. More bones do not repair mitten hands or a melted face.
- **Motion:** timing, weight, contact and camera. Use a fitting learned motion clip when one exists. Use structured keyframes, or a motion proxy, for movement no clip contains.

The December 2026 arena run showed the cost of mixing these budgets. Three agents built the same schoolgirl. The two that modelled her from primitives produced doll-like faces, capsule hands and rigid cloth. The one that used TRELLIS.2 produced a closer outfit and a 5,018,784-triangle, vertex-coloured mesh that could not be reduced cleanly. Proxy-first motion transfer worked, but it could not manufacture identity.

Keep proxy-first for what it solves: novel or coupled kinematics, camera matching, timing, ground contact and transfer onto an existing hero rig. Do not use it as the default way to build an organic character.

## Choose the route first

| Job | Primary stack | First gate |
| --- | --- | --- |
| Stylised or anime humanoid from one illustration | Prepare an A/T-pose colour image plus aligned grey-clay or normal image. Build a coarse mesh with VecShape, TRELLIS.2 or Pixal3D. Refine with Direct3D-V3 1.1 at 1536, 16 steps, FDG guidance 9, or compare Pixal3D and Hunyuan3D. Repaint with UltraTex, the Direct3D albedo model or Qwen projection. Use HairDeck for hair cards and bones. | Close-up of face, hands and hair before any rig work. If they fail, regenerate or swap the base mesh. |
| Rig-first humanoid where face and hands are the hero | Start from a mesh with fingers, eyelids, lips and limb loops: MPFB2, VRoid, MetaHuman-compatible input, or a Charakuru-style split head and body workflow. | Base topology and face shapes, then texture and rig. |
| One high-fidelity object, hand or garment with exact control | Procedural SDF or code-built geometry, authored pattern pieces, 4K procedural maps, baked lighting, and a blind critic gauntlet. The Lace Glove scene is the reference case: 16.5 hours and 38 rounds for one hand. | Only use when the iteration budget supports dozens of close-up comparisons. |
| Walk, run or common action | Mocap or video-to-motion first: GEM-X, Kimodo, Mixamo or a game clip library. Retarget, clean foot plants and check joint limits. | Foot plant, hip jerk and contact sheet at normal speed. |
| Novel kinematics: crawling transition, serpentine neck, hinged swarm, mechanical coupling | Colour-coded proxy blockout and transfer. Read `references/proxy-first-transfer.md`. | Split-screen proxy check, then baked transfer. |
| Camera, timing or contact problem | Graybox, camera fit and timing charts before hero detail. | Camera and contact match against the reference. |

## Workflow

Run the stages in order. Each stage has a gate. Skip a stage only when its gate is already proven.

1. **Write the delivery contract.** Name the file formats, runtime or viewer, triangle and texture budgets, bone and face requirements, animation length, camera and evidence. A browser GLB needs UVs, textures and animation that survive export. An offline film can keep the dense source mesh. VRM needs a humanoid skeleton, spring bones and expressions.
2. **Prepare the reference properly.** Turn a mood image into generator inputs: neutral A/T pose, arms 35 to 45 degrees from the torso, empty hands, flat lighting, plain background, matched front, side, back and three-quarter views. Split head and body if the face is small in frame. Make an aligned grey-clay or surface-normal image for geometry conditioning. Keep the original illustration for colour and identity checks.
3. **Prove identity on one hero frame.** Generate or build a candidate and render it in the final light and camera before building the set. Compare close-ups of face, hands, hair and silhouette against the reference. List the three worst differences. Fix those, or change route. A blind A/B comparison against the reference beats a numeric score.
4. **Generate with a cascade.** One checkpoint rarely delivers a finished character. For geometry, feed VecShape or TRELLIS.2 a clean colour image, and feed Direct3D-V3 an aligned clay or normal image. Compare coarse bases under identical refiner settings, seeds, steps and resolution. Clean the coarse mesh with WTiVo or a remesh when needed, but keep enough shape for the refiner. Log the source image, seed, tokens, steps, resolution and raw output. Settings and hardware are in `references/high-fidelity-characters.md`.
5. **Audit and recover the surface.** Run `scripts/glb_audit.py` on every export. Keep three tiers: raw source, render LOD and runtime LOD. For colour-only or many-island meshes, weld before reduction, then use the generator's low-poly workflow, or transfer colour to a clean low-poly and bake it to a 2K or 4K image before aggressive decimation. Quad remesh drops colour attributes; transfer or bake afterwards. A runtime humanoid should normally land at 30k to 100k triangles with baked PBR maps, not a 5M-triangle browser asset.
6. **Fix anatomy before rigging.** Check separate fingers, eyelids, lips, ear and jaw shape, hair cards and cloth openings. Generate the head as its own part when needed. HairDeck makes stylised hair cards with UVs, colour, skinning and spring-bone chains. If the face and hands already fail in close-up, stop. Rigging, weights and expressions cannot add missing anatomy.
7. **Rig and stress-test.** Fit a humanoid armature or use UniRig, SkinTokens, WAS Character Rig or a character kit. Add finger bones and face shapes. Name and label parts: `hair`, `skirt`, `cape`, `sleeve`. Audit evaluated weights, not only joint traces, then test extreme shoulder, hip, knee and finger poses. Export a test GLB or VRM and re-import it.
8. **Add secondary motion with the right solver.** Use spring-bone chains for hair, ribbons and light sway: VRM SpringBone, KawaiiPhysics, Godot `SpringBoneSimulator3D`, Blender VRM add-on, or WAS Character Springs. Use a handle or runtime cloth layer for skirts, capes and robes: openClothSim or AnimeVRM.engine cloth. Use Blender Cloth or Chaos Cloth only for offline hero shots or engine-specific work. Add body and hand colliders, then check walking, sitting and turning.
9. **Choose motion before blocking.** Retarget a learned clip for standard locomotion and actions. Use keyframes in Blender code when no clip fits and physics-based procedural stepping is adequate. Reserve the colour-coded proxy for novel, coupled or non-humanoid kinematics, or for camera and contact planning. Verify ground contact, foot slide, hip jerk, silhouette and timing on a contact sheet.
10. **Transfer, bake, dress, export and verify.** If a proxy drives the hero rig, transfer with constraints, bake to visual keys, clear constraints and check quaternion continuity. Match camera and scale with `ba.camera.fit` or the camera extraction notes. Light and dress the set after the hero passes close-up review. Bake contact-coupled effects from measured contact frames. Round-trip the export, profile it in the target viewer, and record what failed.

## Hard rules

- Do not build an organic hero character from primitives when a proper topology base or generation stack is available. Primitives are for proxies, deliberate low-poly style and blockouts.
- Do not feed a corridor illustration or another busy scene directly into an image-to-3D generator and expect a clean character. Prepare the pose, views and conditioning image first.
- Do not trust a single checkpoint to produce a finished character. The public high-fidelity workflow chains image preparation, coarse mesh, refinement, cleanup, texture and rigging.
- Do not compare generators from labelled thumbnails. Match input image, pose, conditioning image, seed, steps and resolution. The VecShape-versus-TRELLIS.2 frame in the PixelArtistry video shows two Direct3D-V3 max-detail runs with different coarse bases.
- Do not rig a mitten, a melted face or fused fingers. Change the base mesh, split the part or add the missing topology first.
- Do not blind-decimate a vertex-colour-only mesh or a generated GLB with thousands of UV islands. Use the low-poly pipeline in the graph, or transfer and bake before reduction.
- Do not rely on hand-keyed sinusoidal sway, painted skirt weights or offline Cloth as runtime secondary motion when spring-bone and runtime cloth helpers exist.
- When the target character genuinely matches a permissively licensed humanoid base in style, proportions and subject type (CC0 VRoid/VRM samples, MPFB2, MHR), restyling that base is a valid scoped fallback for face topology, blendshapes and fingers. Check the licence, record the base, and do not present a restyled base as an original mesh or as proof of reference-to-mesh generation. For arbitrary characters, use the generative reference-to-mesh route.
- For offline hero shots, lock stance feet with analytic IK before cloth: detect stance phases, anchor the toe, solve two-bone IK in armature space, allow a small hip drop for reach, and verify zero drift after GLB reimport. Then simulate the skirt against the corrected legs and bake to morph targets. Use runtime cloth or spring bones for shipped game characters.
- Do not let a numeric audit redesign the art direction. Fix sight failures in close-up first; counts follow.
- Do not let a proxy blockout own character identity. Proxies only hold motion, camera and contact.
- Do not prefer a hand-written procedural walk when a fitting learned clip can be retargeted and cleaned.
- Do not report checks that were not run. Audit the GLB, weights, contacts and re-imported file.

## Modes of use

- **Character build (primary):** `references/high-fidelity-characters.md` plus the generators and plugins in `references/tool-catalog.md`.
- **Motion design and transfer:** `references/proxy-first-transfer.md` for scoped proxy use, archetypes, transfer math and Baku recipes.
- **Motion and camera research:** `references/video-and-camera-extraction.md` and `references/principles-and-motion-math.md`.
- **Look-dev, physics and shipping:** `references/lookdev-physics-and-optimization.md`, with `scripts/glb_audit.py` for export checks.
- **Local tool execution:** `references/tool-orchestration.md` for Baku, Blender, `llm-serve`, ComfyUI, MLX and review tools available on this machine.
- **Research evidence:** `references/research-2026-12-25.md` for the evidence log, repo survey and migration notes.

## What changed in the December 2026 rewrite

**Kept:** context isolation, camera-first planning, split-screen and close-up critique, high-bandwidth batching, motion math, transfer and bake formulas, contact-synchronised physics, LOD and export gates.

**Demoted:** proxy-first. It is now a tool for novel or coupled kinematics, camera, contact and transfer. It is not the opening move for every character. `references/proxy-first-transfer.md` and `references/video-case-study.md` are scoped accordingly.

**Removed or replaced:**

- The claim that direct rig animation always fails and that every subject must start as a primitive rig.
- Primitive-built organic hero characters as a normal route to final quality.
- TRELLIS.2 as the default humanoid generator, with no mention of refinement, clay inputs, texture recovery or topology.
- The assumption that auto-riggers and skinning tools fix face and hand quality.
- Offline Blender Cloth as if it were portable secondary motion. Use spring bones or a runtime cloth helper for shipped characters.
- Hand-keyed sinusoidal sway and painted skirt weights as the standard secondary-motion solution.
- The static December 2026 tool matrix as a complete picture of available generators.

**Verdict:** keep the skill, rebuild its centre of gravity. The motion, camera, transfer and critique parts remain useful. Abandon the universal proxy-first and primitive-first doctrine for character identity and topology.

## Reference library

Read only the file that matches the current task:

- `references/high-fidelity-characters.md`: the current character pipeline from reference preparation through generation cascades, retopo and colour bake, base-mesh rules for faces and hands, hair, rigging, cloth follow, export contracts and hardware tables.
- `references/tool-catalog.md`: curated repos, plugins, models and workflows with primary links, licence notes, agent fit and limits.
- `references/research-2026-12-25.md`: the evidence dossier, five DeepSeek research summaries, local experiments and the migration record.
- `references/proxy-first-transfer.md`: scoped proxy-first motion design, archetypes, transfer and bake math, and Baku recipes.
- `references/principles-and-motion-math.md`: timing, spacing, squash and stretch, springs, camera shake and the defect taxonomy.
- `references/video-and-camera-extraction.md`: motion bibles, motion extraction routing, camera matching and split-screen critique.
- `references/tool-orchestration.md`: local Baku, Blender, `llm-serve`, ComfyUI and review-tool workflow.
- `references/lookdev-physics-and-optimization.md`: look-dev checklist, contact-coupled physics, gameplay rules and optimisation gates.
- `references/video-case-study.md`: the case study that produced proxy-first, with its scope and limits.

## Scripts

- `scripts/glb_audit.py`: standard-library GLB audit. Reports meshes, triangles, attributes, UVs, textures, skins, joints, animations and warnings. Tested on the three arena GLBs.
- `scripts/anim_math.py`: squash and stretch, `SmoothDamp` and spring curves, Rotation Minimizing Frames, quaternion continuity and spacing tables.