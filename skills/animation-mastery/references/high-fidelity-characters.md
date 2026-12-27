# High-fidelity characters: generation, topology, rig, secondary motion and export

Evidence date: 25 December 2026. Sources and repo metadata are in `tool-catalog.md` and `research-2026-12-25.md`. Treat model star counts, prices and versions as moving targets. Re-check a licence before shipping.

## 1. The rule that replaces primitive-first

Identity, deformation and motion are separate budgets.

A high-quality public character workflow looks like a relay, and every hand-off changes the failure mode:

1. A clean A-pose or turnaround image gives the generator something it can read.
2. A coarse mesh fixes silhouette and proportions.
3. A refiner adds surface detail from a grey-clay or normal conditioning image.
4. A low-poly or retopology stage rebuilds usable topology.
5. Texture generation or projection adds colour.
6. A base with real fingers, eyelids and hair cards carries rigging and face shapes.
7. A humanoid rig, spring bones and a runtime cloth helper make it move.
8. A cleaned motion clip or keyed action supplies the performance.

The arena run skipped steps 1, 3, 4 and 5. The agents either built the identity from primitives or took a raw 5M-triangle TRELLIS mesh into rigging. Both routes paid for that choice in the face, hands, cloth and export.

Use primitives for proxies, blockouts, deliberate low-poly toys and test rigs. Do not use them to prove that organic character identity can be achieved.

## 2. Reference preparation

A full illustration in a corridor is a mood reference. It is poor input for image-to-3D because the body is occluded, the pose is asymmetric and the background competes with the silhouette.

Prepare these files before generation:

- **Colour beauty image:** the original illustration, used for identity and for texture generation.
- **Neutral A-pose or T-pose image on white:** full body, arms 35 to 45 degrees from the torso, empty hands, feet apart, flat light. Keep the outfit and hair.
- **Turnaround images:** front, side, back and three-quarter. For hero faces, make four head views and four body views separately, as Charakuru does.
- **Grey-clay image:** same camera, pose, framing and proportions as the colour image. The Direct3D-V3 authors recommend a white-clay or surface-normal image made by an image editor such as GPT Image 2.5 or Qwen Image 2.1, or a normal predictor such as Lotus-2. Keep the fine grooves, seams, hair locks and cloth folds visible in the clay.
- **Part crops:** separate head, hands, hair, jacket, skirt and shoes when one image loses face or hand resolution. Each crop should include the hidden overlap that will cover its seam.
- **Face and hand close-ups:** the reviewer will judge these first. Put them in the evidence folder.

Input pose can dominate the result. In Gakushi's TRELLIS.2 tests, an arm resting against the torso produced a webbed arm-to-torso sheet. Redrawing the character in an A-pose with the arms 35 to 45 degrees out reduced arm thickness near the torso from 0.315 to 0.049 of body height. No weight fix repaired it, because the problem was geometry.

## 3. Generation cascade

### 3.1 What VecShape and Direct3D-V3 each do

**VecShape** is a coarse, untextured image-to-mesh generator and Stage 1 of Direct3D-V3. It is a vector-set latent model: DINOv2 features feed a 25-block flow-matching transformer that samples 4,096 tokens, then an implicit signed-distance decoder and marching cubes produce a mesh. Released settings are 50 steps, guidance 5.0 and a 512 lattice. The output is a dense triangle mesh, typically 1.5M to 3M faces, with no UVs or colour.

- Hardware: the original weights total 17.44 GB. An INT8 ComfyUI route peaks near 4.8 GB VRAM and takes about 90 seconds on an RTX 5080 or about 165 seconds on an 8 GB laptop.
- Apple Silicon: `dgrauet/VecShape-mlx` uses MLX and about 18 GB peak on an M2 Pro 32 GB. It takes about 19 minutes for one mesh at full settings. A `low_ram` mode streams blocks from disk.
- Licence nuance: VecShape is MIT except two parts adapted from Tencent Hunyuan FlashVDM. MostAadTech's MIT node pack replaces those parts. Review `NOTICE` before EU, UK or South Korean distribution.
- Use the original colour image for VecShape. It follows the outline and pose of its input.

**Direct3D-V3** is a native-voxel SDF diffusion refiner, not a first-stage generator. Its cascade has 512, 1024 and 1536 stages. Each stage adds surface detail near the coarse mesh. Version 1.1 added a base-colour albedo model; it does not generate roughness, metallic or normal maps and does not rig.

- Conditioning: use the original colour image for the coarse generator and the aligned grey-clay or normal image for the refiner. The refiner sharpens what the coarse mesh and conditioning image show. It cannot rebuild missing structure.
- Max-detail recipe from the PixelArtistry pack: raw coarse mesh, 1536, single stage, 16 steps, FDG guidance 9, 150k tokens. 25 steps produced eye artefacts. The default 1024 resolution runs the 512 and 1024 stages; choose 1536 to add the third stage. Use cascade when a cleaner closed mesh matters more than fine detail, and single-stage max detail when chasing sculpt detail.
- Low-VRAM presets in the same pack: 8 GB mode uses 75k tokens; 6 GB mode uses 50k. Lowering tokens scales the mesh down and loses fine detail. The measured "8 GB" run was a software cap on a 16 GB card, not proof on a real 8 GB card.
- Albedo: version 1.1 can bake a 2048 to 4096 base-colour atlas from the colour image. This is albedo only. Use UltraTex, a PBR generator or projection for full materials.
- Output: dense triangle meshes, commonly 8.5M to 29M faces and 290 to 520 MB at 1536, with open edges and loose shells. Clean it before considering it a runtime asset.
- Cost: original weights are about 24.5 GB for geometry and albedo. A tested 16 GB ComfyUI run at 1536 with TRELLIS.2 coarse input, WTiVo cleanup and texturing took 12.2 minutes, about 13.1 GB extra VRAM and 38.7 GB system RAM. A low-VRAM 6 GB mode still used about 33 GB system RAM. The upstream Python loader is not a 16 GB-card recipe; stage-wise INT8 ComfyUI nodes are.

### 3.2 The PixelArtistry seven-workflow reflex

The public pack at `pixelartistry/PixelArtistry-Direct3D-V3` is the clearest complete local example. All seven graphs share the same chain: image → coarse mesh → cleanup → Direct3D-V3 → preview → UltraTex texture stage.

| Workflow | Purpose | Key difference |
| --- | --- | --- |
| 01 Default | First complete run | VecShape or TRELLIS.2 switch, WTiVo or remesh cleanup, Direct3D-V3 cascade, 16 steps, clay image, UltraTex. |
| 02 Max Detail | Hero geometry | Raw coarse mesh, single stage, 16 steps, FDG 9, 150k tokens, clay image for geometry and colour image for texture. |
| 03 Multiview | Back and side detail | Adds back, left and right views to the refiner. |
| 04 Low Poly | Game-ready mesh | Decimates to 20k triangles before texturing, then bakes. |
| 05 Low VRAM | Constrained VRAM | 75k token cap and lower resolution. |
| 06 Your Mesh | Refine an existing mesh | Direct3D-V3 only, with an aligned clay image. |
| 07 Clay Image | Helper | Turns the colour image into a grey-clay image with Qwen Image 2.1. |

The workflow is not equally tested everywhere. The pack README reports full runs of workflow 05 twice under a software 8 GB cap and workflow 01 with VecShape on the dwarf in 566 seconds. It marks workflows 02 to 04 and 06 as loading cleanly but not run end to end in that form. Read the state block before promising a first-run result.

### 3.3 What the VecShape comparison frame actually shows

The attached frame comes from PixelArtistry's video `a6HRIrXJEkA`, at 15:01 of 25:37. The frame is labelled TRELLIS 2.0 on the left and VECSHAPE on the right.

The transcript at 14:53 to 15:10 and 21:00 to 21:30 shows both sides are **Direct3D-V3 max-detail workflow results**, differing in the coarse mesh:

- Left: TRELLIS.2 coarse mesh, then Direct3D-V3 max detail.
- Right: VecShape coarse mesh, then Direct3D-V3 max detail.
- Both use a colour image and a grey-clay image of the same dwarf.
- The creator says TRELLIS.2 adds a little more overall detail, especially in the face, while the VecShape run looks more accurate and true to the input image.
- Seeds are not published. The README's four-character written test found VecShape faster, watertight and cleaner after refinement, with far fewer open edges, while TRELLIS.2 kept more fine detail in the base mesh. A later 1.1 test found Pixal3D best for a realistic face and eye proportion, TRELLIS.2 sharper, and VecShape cleaner for hard-surface and stylised cases.

**Conclusion:** the image does not show raw VecShape against raw TRELLIS.2, and it does not prove a single checkpoint wins. It shows a five-stage graph with a coarse-mesh switch. The detail comes from the refiner, the clay conditioning image, the max-detail settings and the texture stage. That is why the user's claim about workflow is correct.

### 3.4 Choosing the coarse base and the other generators

| Generator | Best use | Strengths | Limits |
| --- | --- | --- | --- |
| VecShape | Fast coarse base for Direct3D-V3 | Clean watertight shell, 90 seconds, low VRAM, accurate silhouette | No colour or UVs, rounder detail, weaker faces than a dedicated model |
| TRELLIS.2 | General open image-to-mesh with PBR and texture | 13.9k stars, MIT, one model for shape and material, 4B sparse O-voxel model, local 16 GB class | Dense output, many open edges and islands, anime textures can come out nearly black, not rig-ready |
| Pixal3D | High-fidelity textured character or multi-view | Pixel-aligned PBR, better face and fur detail in comparisons, MIT | CUDA and the TRELLIS.2 stack, 15 GB class, young project |
| Hunyuan3D 2.1 | Chibi and closed-mesh bases | Clean closed mesh, fast, bright colours on chibi in Gakushi's tests | Blue eyes turned brown or grey on standing characters, weaker faces on 2-mini Turbo, custom licence |
| Hunyuan3D 3.6, Seed3D 3.0, Hi3D v3, Meshy 7.5, Rodin Gen-2.5 | Hosted hero assets and whole-product workflows | Higher face counts, PBR maps, part splitting, automatic rigs, artist-style low-poly modes | No open weights for most 3.x services, cost and data terms, rigs are drafts and often miss fingers |

TRELLIS.2 and Pixal3D are the strongest open local PBR choices as of this date. TRELLIS.2 has more community tooling and a built-in texture path. Pixal3D has the edge on face and pixel-aligned detail in one 5090 comparison and in the PixelArtistry 1.1 bust test. Direct3D-V3 is the strongest open geometry refiner in this survey when paired with a clean coarse mesh and clay input.

For anime specifically, the texture path fails often enough to plan for it. Gakushi and VRAM16 both saw TRELLIS.2 turn anime or chibi illustrations nearly black and metallic. Workarounds were the community ComfyUI-Trellis2 node, retexturing from the colour image with UltraTex or Qwen projection, or Hunyuan3D 2.1 for chibi. Generate geometry and colour as separate stages for anime.

## 4. Faces and hands

There is no strong permissively licensed single-image generator that produces production-quality hands and faces for an anime humanoid. Rigging, weights, shape keys and more bone chains cannot add anatomy that is not in the mesh.

Three routes work:

1. **Split generation.** Generate the head and body as separate parts from separate multi-view references. Charakuru's seven-step kit uses eight views, four of the head and four of the body, then about 100k-polygon quad meshes. PixelArtistry's Split Character workflow gives each part the full image resolution, so the face is not a postage stamp on a full-body atlas. Its tested budgets are about 9,000 triangles for the body, 4,500 for the head, 2,000 for cloth and 2,200 per arm or leg. Each part image includes the overlap that hides the seam.
2. **Start from a topological base.** Use MPFB2 for a free, Blender-native human with real fingers, eyelids and loops, MHR for Meta's parametric body with hands, face blendshapes and LODs, or VRoid for anime avatars. Fit, sculpt or texture onto that base. MetaHuman-compatible inputs suit realistic close-ups.
3. **Project a face texture.** Generate the face and hands as painted or projection-mapped regions with FaceBuilder, Headshot, Modddif/Motif or a custom projection pass. This fixes colour and feature crispness but not mitten geometry.

Charakuru's workflow is worth copying even when its Tripo generator is not used: eight-view split generation, part review, quad assembly, donor weight transfer and finger finishing, spring bones with leg colliders, a 26-key to 31-expression map, and a completion-evidence checklist. Its licence forbids redistribution as a kit and its generator depends on Tripo, so borrow the steps, not the package.

For hair, **HairDeck** is the strongest public answer found. It turns one image into stylised hair cards with per-card UVs and colour, plus spring-bone chains with skinning, and exports GLB or VRM. It runs on CUDA, Windows, Apple MPS and ROCm. Limits: card hair only, gated SAM 3 and DINOv3 dependencies, and some internal geometry in cards.

A practical face gate:

- Render a close-up that fills at least one third of the frame height.
- Check separate fingers, thumb, eyelids, iris and pupil, mouth line, jaw silhouette, hairline and ear.
- Compare against the reference at the same size, not against the generator turntable.
- If the face reads as a mask or the hands as mittens, stop before rigging. Regenerate the head or hand part, switch base, or use a topology base.

## 5. Topology, colour and texture recovery

### 5.1 Three LOD tiers

Keep three assets per character:

| Tier | Purpose | Typical size | Requirements |
| --- | --- | --- | --- |
| Source | Colour or detail truth | 5M to 30M triangles | Raw generator output plus the input references. Keep hidden. |
| Render LOD | Close-up and cinematic rendering | 300k to 1.5M triangles | Weld, moderate Collapse, vertex colour or baked texture, good normals. |
| Runtime LOD | Game, VRM or browser | 30k to 100k triangles, or a quad base for rigging | UVs, 2K or 4K albedo, normal and roughness/metallic, weights, max four influences. |

Do not make the 5M-triangle source the browser asset or the rigging base.

### 5.2 What actually breaks colour

Two different failures are common:

- **Vertex-colour mesh under Blender Collapse.** In our 25 December test on the arena's actual TRELLIS.2 GLB, one Collapse pass took 5,018,784 triangles to 1,141,251 and stopped at that floor. D4's test on clean synthetic geometry kept colour intact through the same operation, so topology and attribute state matter. The arena mesh has enough non-manifold or split structure to stop reduction. A coarse colour-sampling check on the decimated mesh was inconclusive because the raw source is already dark overall, so rely on visual close-ups for colour loss and on the triangle count for the reduction floor.
- **Textured GLB with many UV islands.** Creators measured TRELLIS.2 and Pixal3D GLBs with 5,000 to 8,750 UV islands. Decimating after export mashed islands together and broke the texture. Lowering `target_face_count` inside the generation graph to 30k kept the face and re-unwrapped and re-baked correctly; 10k broke eyes and mouth.

### 5.3 Recovery routes

Use the first route that matches the asset:

1. **Rebuild inside the graph.** For a textured TRELLIS.2 or Pixal3D output, use the graph's low-poly mode or built-in high-to-low bake. This is the safest route because it sees the texture and correct islands. PixelArtistry workflow 04 decimates to 20k before texturing.
2. **Bake first, then reduce.** If the colour exists only as vertex colour, transfer it to a UV-unwrapped proxy as a 2K or 4K base-colour image. This decouples colour resolution from vertex count. Then you can decimate or quad-remesh the proxy freely.
3. **Weld then reduce.** For geometry-only or moderate reduction, weld coincident vertices before Collapse. Merge by distance on an already-textured mesh can scramble UVs. Do not run it after baking unless you keep UV seams.
4. **Quad remesh for deformation.** QuadriFlow and Voxel Remesh drop colour attributes in Blender 5.3. Quad-remesh an uncoloured or baked proxy, then transfer colour or bake from the source. AutoRemesher and Quadify/NexTopo/B-remesh are options; B-remesh is Windows-only, and the newer add-ons are GUI-first with little independent evidence.

### 5.4 Headless colour recovery pipeline in Blender 5.3

Tested locally by D4 on synthetic geometry and being verified on the arena TRELLIS mesh:

1. Import the raw GLB. Record its colour attribute name, domain and type (`COLOR_0` usually arrives as `Color`, `CORNER`, `BYTE_COLOR`).
2. Duplicate the mesh. Remove its colour attributes before geometry-only reduction.
3. Weld by distance if the mesh has open or split geometry. Run Collapse decimation in passes. If it stalls, weld the result and decimate again.
4. Select the clean low-poly, create a colour attribute with the same name and domain, then add a Data Transfer modifier using the raw mesh as source:
   - `use_loop_data = True`
   - `data_types_loops = {"COLOR_CORNER"}`
   - `loop_mapping = "POLYINTERP_NEAREST"`
   - `layers_vcol_loop_select_src = "ALL"`
   - `layers_vcol_loop_select_dst = "NAME"`
   - Apply the modifier.
5. Smart UV Project or an equivalent unwrap.
6. Bake the transferred colour to a 2048 or 4096 PNG: Emission shader driven by a Color Attribute node on the source, target material with an active Image Texture node, Cycles CPU or GPU, `bpy.ops.object.bake(type="EMIT", margin=8)`.
7. Replace the bake material with a Principled BSDF using the baked atlas, export a GLB, and run `scripts/glb_audit.py` to confirm UVs and textures.

Blender 5.3 API traps: the old `layers_vcol_sel_src` and loop-data `COLOR_VERTEX` fields are gone. Use `layers_vcol_loop_select_src`, `layers_vcol_loop_select_dst` and `data_types_loops`. The target must already have a colour attribute with the matching name for `NAME` mapping to work. `quadriflow_remesh` no longer takes `use_paint_symmetry`.

### 5.5 Texture stage

- Use the generator's PBR output when it is good: Pixal3D and TRELLIS.2 produce full PBR material data; Direct3D-V3 albedo is only base colour.
- UltraTex projects a colour image through generated views. The packed workflow uses 10 views at 1024, 25 steps and a 2048 albedo bake. Raise views and atlas only after the geometry and UVs pass review.
- SUPRA-Tex is a new MIT option for super-aligned PBR textures from existing geometry and images, but it is Linux/CUDA only and new.
- Check metallic defaults and colour space. glTF defaults vary by viewer; missing metallic can render black or mirror-like. Base-colour textures are sRGB, while glTF `COLOR_0` is linear. Verify one known swatch through the full bake and export chain.
- Keep eyes, brows, lashes and mouth on separate geometry or atlas islands when the face is the hero. Vertex colour at 1024 cannot keep them crisp.

### 5.6 Front-projection fallback for a front-facing hero shot

When the available refiner returns only geometry, a front-facing walk shot can still pass without a full UV bake:

- Decimate the clean refiner mesh to the runtime budget first. In schoolgirl-v1, a clean 359,998-triangle Direct3D 1536 mesh reduced to 120,000 triangles in 1.6 s, unlike the raw 5M TRELLIS mesh.
- Build planar UVs from the rest-pose x and z extents into the foreground bounding box of the clean A-pose illustration. Use that illustration as the base-colour texture.
- Erode the silhouette by about 6 px, then extend foreground colour outward 48 px into the background. This replaces white and grey streaks where the mesh overruns the illustration.
- Pin hand and finger UVs to one clean skin pixel so planar projection cannot pull red blazer or hair colours onto the hands.
- Keep a corner colour attribute for analytic weight classification, but export with vertex colour disabled so it does not multiply the texture.
- Limits: side and back views stretch or repeat front colours, and the face reads as painted rather than sculpted. Use this for a preview or a locked front shot, not a 360-degree hero asset.
- Depth collisions are the hidden failure. Every surface at the same x and z shares one texel, so inner elbows, armpits and torso sides sample the blazer edge, shirt or background. Silhouette erosion and hand pins do not fix this. A reviewer saw a pale, torn patch at the elbow in schoolgirl-v1. Use a seam-aware UV atlas and a multi-view or painted bake when arms are visible.
- Motion is a separate budget. The same run passed a texture patch but failed motion review because it reused a procedural sine walk. Do not reuse an old procedural cycle as the final motion ascent.
- Validated result for what passed: schoolgirl-v1, 120,000 triangles, 4.33 MB animated GLB, 1024x1536 embedded texture, UVs, normals, 22 joints, one 6.0 s Walk action, clean reimport. The available Direct3D-V3 workflow through llm-serve returns untextured GLBs only. Motion and elbow colour still failed review; see research-2026-12-25.md section 7.

### 5.7 Second-pass head replacement and 360 bake (schoolgirl-v2, validated)

When the body mesh is usable but the refined face is not, replace the head instead of trying to paint over smooth geometry:

- Cut the old head above the collar (z > 0.332 of a 1 m character) and add a smooth procedural anime head: ellipsoid skull with jaw taper, separate neck bridge, UV-planned skin texture with blush, socket shading and nose dot. Keep the old long back hair below the cut and cover the crown with a dark scalp shell.
- Build separate sclera, iris, upper lash, lower lash, brow and mouth meshes that conform to the head surface by raycasting the head BVH. Give eyelids a skin-coloured blade mesh bound to `eyelid.L/R` bones; translating the blade 17.6 mm down closes the eye. Keep the crown and bangs rigid on the head (z > 0.402), spring-weight only lower hair, tuck lower cards 36 mm behind the shoulders, and hide scalp gaps with a hair shell.
- For texture, unwrap once with xatlas (615 charts at 2048 px on the 120k body). Bake each texel from two sources: the front illustration where the surface faces front and is not occluded, and TRELLIS-2's raw 5M-triangle vertex colours (2.4M vertices, linear to sRGB, affine-colour-calibrated to the front art, 4-nearest sampled) everywhere else. Force the clean front face region, erode the front foreground 4.5 px, and dilate 20 px. This removes elbow depth collisions and gives usable side and back colour without image generation. TRELLIS vertex colour is soft on small print, so keep the front illustration dominant.
- For weight and simulation debugging: restrict hair masks by region (luma-only hair masks misclassify dark tights and skirts), classify the skirt as a radial shell outside the leg axes instead of by colour, and always convert chain targets with the pose delta `M = pose_matrix @ rest_inv`, not the raw pose matrix. Verify evaluated edge stretch and secondary deviation before rendering. Validated result: schoolgirl-v2, 139,239 tris over 4 meshes, 128 joints, one 6.0 s Walk clip starting at 0.0 s, audit warnings none, max secondary deviation 7.1 cm hair (crown 0.0) and 9.7 cm skirt, sampled on all 144 frames. Lower loose hair cards were trimmed after review; 28 of 52 hair-chain bones carry weights.

## 6. Rigging and skinning

Rigging is a commodity relative to mesh quality, but still needs review.

- **Automatic riggers:** SkinTokens (MIT, successor to UniRig) predicts skeleton and skin weights from one mesh, with a CLI and Hugging Face Space, needing about 14 GB NVIDIA VRAM. UniRig is SIGGRAPH 2025 and widely used. WAS Node Suite `Character Rig` fits a VRM humanoid with finger and eye bones inside ComfyUI. Mixamo, Uthana and Auto-Rig Pro are paid or hosted alternatives.
- **What auto-riggers miss:** finger chains on generated mitten hands, facial bones and blendshapes, hair and cloth chains, and good weights where limbs, coat and torso meet. In one four-view test, all three auto-rigs added a skeleton but none added finger bones.
- **Base-first rule:** a donor body, MPFB2 or MHR gives fingers, eyelids and limbs that can actually bend. Transfer weights from a donor when possible, then finish fingers and face by hand or local automatic weights.
- **QA gates:** audit evaluated vertex weights for zero-weight vertices and more than four influences. Test shoulder, elbow, finger curl, hip, knee, ankle, head turn and sit poses. Check blazer or collar clipping. Re-import the GLB or VRM and play the animation in a second viewer. A clean joint trace can still hide a swapped thigh and shin weight, as happened in the arena run.
- **Part names:** label hair, skirt, cape, sleeve, prop and body parts in node names. Helpers and riggers use those labels or skin weights to find what hangs and what is held.

## 7. Secondary motion: springs, runtime cloth or bake

| Need | Use | Tools | What to verify |
| --- | --- | --- | --- |
| Hair, ribbon, earring, light accessory sway | Spring-bone chain | VRM SpringBone, three-vrm, UniVRM, Blender VRM Add-on, KawaiiPhysics, Godot `SpringBoneSimulator3D`, WAS Character Springs | Root attachment, collision with head and shoulders, sway in walk and turn, no stretch. |
| Skirt, robe, cape, coat, sleeves | Runtime cloth on skinned garment | openClothSim in three.js, Unity and Unreal; AnimeVRM.engine cloth in three.js | Holds follow the bones, hem stays outside legs and hands, frame time, sitting and stepping. |
| Offline hero shot or engine-specific film | Baked cloth or contact simulation | Blender Cloth, Unreal Chaos Cloth, Baku cloth solve, ppf-contact-solver | Re-bake per shot, check penetration and contact frames, do not promise glTF portability. |
| Garment patterns and bone chains from images | Research or newer authoring tools | TailorRig (code not released), Humanoit garments and drape, HairDeck chains | Licence, maturity, whether the output exports to your runtime. |

Key facts:

- **openClothSim** was released 22 December 2026 under Apache-2.0. It adds a position-based cloth layer to an already skinned garment. Up to 640 handles track the cloth; each bone gets a convex collider and hands get probes. Benchmarks on an Apple M4 Pro are 3.3 ms per frame in three.js and 2.2 to 5.3 ms in Unity. Limits: garment must be skinned, two garments do not collide with each other, no self-collision, garment morph targets are not read, and the project is days old. Its three.js test suite passed 35/35 tests locally with a 30 s timeout; two high-knee tests exceeded the default 5 s timeout on this M1.
- **AnimeVRM.engine cloth** supports skinned VRM garments and separated bone-less parts from generated models in three.js. Treat it as source-available: no licence surfaced at review time.
- **VRM SpringBone** is the portable choice for hair and light cloth. It is cheap and stable but does not drape. Skirts need colliders and often reference bones tied to the legs; otherwise a knee pushes through when sitting.
- **HairDeck** supplies hair cards plus spring-bone chains and skinning in one step from one image. Use it when the character is anime or stylised and card hair is acceptable.
- **TailorRig** is a SIGGRAPH Asia 2026 paper from Tencent LIGHTSPEED. It predicts auxiliary garment bones and skinning from labels. The paper's GitHub link returned 404 on 25 December 2026 and the dataset licence is academic, so treat it as a watch item.
- **Do not hand-key sinusoidal sway** for a hero character when a spring or cloth helper can carry the secondary motion. Painted skirt weights and a single rigid pleated mesh are acceptable only for a short stylised shot with no sitting or knee lift close-up.

## 8. Motion

Prefer a learned clip when one fits. PixelArtistry's local character pipeline compared HY-Motion, Kimodo and Claude-keyed animation on a 2.4 m character. HY-Motion and Kimodo had more energy, but raw foot slide was 27 cm/s and 75 cm/s. Cleaned keyframes reached 0.4 cm/s. The lesson is not "never use generated motion". It is "generated motion needs retargeting and contact cleanup before it ships".

Use this order:

1. Mocap or video-to-motion from a matching action: GEM-X, Mixamo, game libraries, then retarget and lock contacts.
2. Text-to-motion with cleaning: Kimodo or HY-Motion, then foot-plant cleanup, hip smoothing and reach checks.
3. Structured keyframes in Blender code for custom acting, missing actions or precise contact.
4. Colour-coded proxy blockout for novel coupled kinematics, non-humanoid anatomy, camera and timing. Then transfer and bake.

The proxy work is still useful. It is just step 4 of the motion route, not step 1 of every character.

## 9. Export and audit

Run `scripts/glb_audit.py model.glb` before calling an asset done. It reports triangles, vertices, attributes, UVs, textures, skins, joints, animations, duration and warnings.

Typical pass conditions:

- Runtime humanoid: 30k to 100k triangles, UVs, packed 2K or 4K textures, normal map, metallic and roughness, one humanoid skin, 50 or more bones for full fingers, animation channels for the expected clip, no external image URIs.
- Render LOD: up to 1.5M triangles if needed, but keep it separate from the runtime file.
- VRM: valid VRM 1.0 with humanoid bones, expressions, look-at, spring bones and colliders.
- Re-import the final GLB or VRM in a clean process or another viewer. Confirm animation plays, materials survive, vertex colours or textures show, and scale is right.
- Record what failed. A missing test is a limitation, not a pass.

## 10. Hardware and time expectations

| Route | Hardware | Representative time |
| --- | --- | --- |
| VecShape INT8 coarse mesh | 8 GB NVIDIA | 90 to 165 s |
| Direct3D-V3 1.1 max detail, review card | 16 GB NVIDIA, 48 to 64 GB RAM | 8 to 12 minutes for the full graph |
| Direct3D-V3 low-VRAM preset | 8 to 16 GB VRAM, 32+ GB RAM | 4.4 to 9.5 minutes; system RAM is the tight limit |
| VecShape MLX | M2 Pro 32 GB | about 19 minutes per mesh |
| Direct3D-V3 MLX | M2 Pro 32 GB | about 41 minutes at 1024; 1536 much slower |
| Arena TRELLIS.2 on remote L4 | 24 GB L4 | 87 s for 5.0M triangles; 3.6 s per EEVEE frame at 720x960 |
| High-quality local character pipeline, 11 stages | 16 GB NVIDIA and a coding agent | about 4 hours to first playable; 12k-triangle rigged character path is shorter |
| Lace Glove procedural hand | desktop WebGPU | 16.5 hours and 38 critic rounds for one hand |

For an agent with 16 GB Apple Silicon and no CUDA, the practical split is: generate remote on CUDA through ComfyUI, `llm-serve` or a hosted API; do retopo, bake, rig, clothing helpers, camera, render and validation locally in Blender/Baku; move runtime cloth and spring checks to three.js or VRM.

## 11. Evidence gaps to carry forward

- No full Direct3D-V3 + UltraTex run was executed in this research sprint. The pipeline conclusions come from the upstream repos, the PixelArtistry workflows and transcripts, and the agents' local Blender tests.
- openClothSim, HairDeck, SkinTokens, Humanoit and AssetFurnace were verified from READMEs, releases and metadata, not run end to end here.
- The newer Blender retopology add-ons have little independent evidence and no documented batch API.
- TailorRig code is unavailable and its dataset licence needs direct reading before use.
- VecShape and Direct3D-V3 MLX routes exist, but were not benchmarked on this M1 16 GB machine within the research window.
## 12. Scoped restyle fallback, not mesh generation: restyled CC0 VRM base + baked cloth + IK foot lock (schoolgirl-v3, 25 Dec 2026)

**Scope limit added 25 Dec 2026 after user review.** This route is a fallback when a pre-made base already matches the target character's style, proportions and subject type. It does **not** create a mesh from an illustration and will not generalise to a different character. A restyled CC0 base proved the deformation, cloth, contact and export layer; it is not evidence for reference-to-mesh generation. Use it only for restyle work on a matching licensed base; for arbitrary characters use the reference package, part-wise image-to-3D generation (Pixal3D, TRELLIS.2 plus Direct3D-V3 1.1, or another current generator), retopology, texture bake and rigging route, and validate on at least two different characters including one outside the anime schoolgirl type.

Within that scoped restyle case, the schoolgirl-v3 run used the CC0 VRoid sample *Sendagaya Shino* (VRM 0.x, 158 bones, 31,211 triangles, 41 face blend shapes, 5 fingers per hand, separate nails, long hair mesh with hair joints, pleated skirt mesh). The base removed the three failures that two hand-built passes could not fix on this matching character: a mask-like face, capsular fingers and wrist seams.

What the restyle actually took:

- **Face and hands.** Rebuild the material nodes to Principled/emissive as needed and replace image textures rather than repainting geometry: crimson radial iris texture, dark brows/lashes/eyeline, black-tinted hair, warm skin multiply. Use the base's blend shapes by name: closed smile (`Fun`) at 0.24 to 0.33 and two `Blink` peaks at frames 48 and 110. The blink shape moves 702 vertices up to 36 mm; fingers keep 30 bones with relaxed curls of 10 to 28 degrees per joint. No procedural eyelids or capsule fingers.
- **Outfit from textures + overlay geometry.** The base top texture was recoloured: navy vest to red, white shirt kept white, cyan bow to charcoal. Long tailored sleeves, notched lapels, a white shirt-V panel, black cuffs and two gold buttons were added as a skinned `BlazerExtras` mesh, copying weights from the nearest body vertices with KD-tree lookup. The original puffy sleeves stayed in the body mesh as an under-layer so the shoulder armhole never opens; the new sleeve radius covers them. This is more robust than deleting the old sleeve and plugging holes.
- **Tights.** Assign a dark matte material to the lower-body skin faces (z below the waist) instead of repainting textures. Recolour the skirt texture to charcoal plaid.
- **Baked cloth for an offline film.** Separate the skirt material, weld seam duplicates with `remove_doubles` (742 to 381 vertices, 700 triangles, 61 disconnected pleat strips become one manifold), pin the waistband, and add Blender Cloth after the Armature modifier. Pin-group weights need the existing bone weights kept; deleting all vertex groups before simulation leaves pins stranded at the origin. Blend pinned waist weights into the nearest torso (blazer) weights so the vest hem cannot poke through. Five animated ellipsoid colliders (pelvis, two thighs, two shins) give leg collision. Bake 145 frames, sample evaluated vertices, and write one shape key per frame on the unrigged skirt mesh. Exporting with morph targets carries the cloth into a single glTF clip: 381 vertices, 700 triangles, 144 morph targets, max 21.5 cm and mean 3.9 cm displacement from the rigid pelvis baseline in this walk. For an offline shot this avoids VRM SpringBone rigidity and needs no runtime cloth library. Keep openClothSim for three.js/Unity/Unreal runtime delivery.
- **Analytic foot lock.** Raw Kimodo retarget on this rig drifted 0.6 to 5.5 cm per stance. Do not rely on IK constraints whose tail is not the child joint (VRM bones have arbitrary tails). Solve two-bone IK analytically in armature space: cache raw pose matrices per frame, detect stance when toe height stays under 5 cm and foot under 17 cm, anchor the toe at its median position, shift the ankle target by the correction, solve the knee with the raw knee as pole, and convert desired armature-space rotations to pose-bone local quaternions. If the corrected ankle is beyond leg reach, lower the Hips bone by the excess (2.3 cm max here) instead of letting the clamp leave residual slide. Core stance drift went from 2.48/5.54 cm to 0.000 cm in every phase; reimported GLB toe drift is 0.001 mm.
- **GLB export with multiple animated shape-key objects.** In Blender 5.3, `export_animation_mode='ACTIVE_ACTIONS'`, `export_nla_strips_merged_animation_name='Walk'`, `export_morph=True`, `export_morph_animation=True` merges the armature action, the Face blend-shape action and the SkirtCloth 144-key action into one 6.0 s clip. Reimport verified 158 bones, one `Walk` action, blink/smile weights and skirt weights at frames 0, 48, 72 and 144. Audit: 6.91 MB, 5 meshes, 21 primitives, 33,319 triangles, 24,456 vertices, 21 materials, 16 packed images, 158 joints, warnings none.

Order of work that mattered: get a clean textured base and review a neutral close-up before touching animation; build the outfit overlay before the first walk preview; lock feet before cloth (cloth collides against the corrected legs); bake cloth last; light and grade the corridor after the character passes. Do not let a numeric audit redesign the art direction mid-build. The v2 loop chased counts (149k triangles, 128 joints, 52 hair bones) while the face and hands got worse; v3 cut triangles to 33k and joints to 158 while fixing every user-named defect.
