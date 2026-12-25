# Tool catalog for high-fidelity character work

Checked 25 December 2026. Stars, forks, licences and push dates come from the GitHub API that day unless marked otherwise. Counts move daily. This is a shortlist of tools with a clear job, not every 3D repository on GitHub.

## Picks by job

| Job | First pick | Backup or alternative |
| --- | --- | --- |
| High-detail geometry from one image, local CUDA | VecShape or TRELLIS.2 coarse mesh → Direct3D-V3 1.1 with an aligned clay image → UltraTex or albedo bake | Pixal3D for better face and pixel-aligned PBR detail; Hunyuan3D 2.1 for chibi and closed shells |
| High-detail geometry on Apple Silicon | TRELLIS.2 on a remote CUDA target | VecShape-mlx and Direct3D-V3-mlx are real but slow; expect 19 minutes for VecShape alone and much longer for the refiner |
| Complete local image-to-character pipeline reference | AssetFurnace (`image-to-3dlab`) | PixelArtistry workflow pack plus SkinTokens and VRM Add-on |
| Face, hands, garment and hair authoring surface | Humanoit, with MHR as its human base | MPFB2, VRoid, Charakuru's steps |
| Stylised hair cards with bones | HairDeck | WAS Character Springs or VRM SpringBone on hand-made cards |
| Skirt, robe and cape follow | openClothSim | AnimeVRM.engine cloth for bone-less generated parts; hand-built spring chains as fallback |
| Hair sway in Unreal or VRM | VRM SpringBone, UniVRM, three-vrm, KawaiiPhysics | Polish with leg reference bones and colliders |
| Auto-rig and weights | SkinTokens or UniRig | WAS Character Rig, Mixamo or Uthana as fallback |
| Retopology | Low-poly mode inside the generator, or welded Collapse plus bake | AutoRemesher for quads, then transfer or bake colour |
| Texture recovery | Generator low-poly bake or Cycles EMIT bake from accepted detail | UltraTex, Direct3D albedo, SUPRA-Tex |
| Export audit | `scripts/glb_audit.py` | VRM Add-on for Blender, three-vrm, glTF-Transform inspect |

## 1. Generation and refinement

| Repo or tool | Stars | Licence | What it does | Agent fit | Limits and evidence |
| --- | ---: | --- | --- | --- | --- |
| [DreamTechAI/Direct3D-V3](https://github.com/DreamTechAI/Direct3D-V3) | 313 | MIT | Native voxel SDF diffusion refiner, 512/1024/1536 cascade, 1.1 adds albedo. Uses VecShape or a coarse mesh plus clay/normal image. | Python CLI, Gradio; ComfyUI built-ins; staged INT8 nodes for 16 GB. llm-serve worktree `curious-falcon` exposes `direct3d-v3` on `/v1/meshes/generations`; `gcp-g4` returned 1536 GLBs in 42 to 66 s from a coarse mesh up to 128 MiB. | Not a base generator or rigger. The llm-serve recipe returns untextured POSITION-only GLB with no UVs, normals or albedo. Official Python loader is heavy. Needs gated DINOv3. Check FlashVDM and Qwen terms separately. |
| [DreamTechAI/VecShape](https://github.com/DreamTechAI/VecShape) | 51 | MIT plus FlashVDM notice on two parts | Stage 1 coarse-mesh generator, 4,096 tokens, 512 lattice, untextured dense mesh. | Python; INT8 ComfyUI nodes; Apple MLX port. | No UV or colour. About 90 s and 4.8 GB VRAM with INT8. Licence notice matters for EU, UK and South Korea. |
| [pixelartistry/PixelArtistry-Direct3D-V3](https://github.com/pixelartistry/PixelArtistry-Direct3D-V3) | 97 | MIT per README | The video's seven ComfyUI workflows and Windows installer: Default, Max Detail, Multiview, Low Poly, Low VRAM, Your Mesh, Clay Image. | ComfyUI graph; Windows only for Direct3D nodes; UltraTex Linux script untested. | Workflow 05 and 01 with VecShape have full measured runs; 02 to 04 and 06 had not been run end to end in that form. 8 GB is a software cap, not a real 8 GB card. |
| [pixelartistry/PixelArtistry-Direct3D-V3-1.1](https://github.com/pixelartistry/PixelArtistry-Direct3D-V3-1.1) | 61 | See repo licence file | 1.1 workflow with Pixal3D Multiview coarse option and ComfyUI built-ins. | ComfyUI graph. | Blocked by non-commercial Qwen and FLUX.2 weights for some uses. Read the licence table. |
| [pixelartistry/PixelArtistry-Split-Character](https://github.com/pixelartistry/PixelArtistry-Split-Character) | 35 | See repo licence file | Generates head, body, cloth and limbs as separate parts for sharper faces and hands. | ComfyUI plus manual Blender assembly. | Evidence for split-part generation. Assembly is manual; Qwen may redesign hands when asked for spread fingers. |
| [TencentARC/Pixal3D](https://github.com/TencentARC/Pixal3D) | 2,870 | MIT | Single or multi-image to high-fidelity textured PBR mesh with pixel-aligned detail. SIGGRAPH 2026. | CLI and ComfyUI port. | CUDA and TRELLIS.2 stack. In one RTX 5090 test: 57.5 s, 15.3 GB peak, more fur and knit detail than TRELLIS.2. |
| [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | 13,945 | MIT | 4B sparse O-voxel model, shape and PBR texture generation up to 1536. | ComfyUI, Python and community nodes. | Dense output with many islands and open edges; anime texture path sometimes turns black or metallic; needs texture fallback. |
| [yoslo59/TRELLIS-Studio](https://github.com/yoslo59/TRELLIS-Studio) | 458 | MIT | Local studio app around TRELLIS.2 and Direct3D-V3 profiles with UniRig. | Desktop app. | Some bundled profiles depend on non-commercial UltraTex weights and separate agreements. |
| [Bingeljell/image-to-3dlab](https://github.com/Bingeljell/image-to-3dlab) (AssetFurnace) | 1,527 | Apache-2.0 | Local chain: prompt or image → Pixal3D, TRELLIS.2 or Hunyuan3D → Pixel Match projection → SkinTokens rig → 21 motion presets → GLB. | CLI and MCP server. | Best open reference architecture. Quality claims are self-published; tests can skip real model backends; v0.8.0 shipped 23 Dec 2026. |
| [tanis2000/comfyui-vecshape-mlx](https://github.com/tanis2000/comfyui-vecshape-mlx) and [comfyui-direct3d-v3-mlx](https://github.com/tanis2000/comfyui-direct3d-v3-mlx) | 0 | MIT | Apple Silicon ComfyUI wrappers around MLX ports. | ComfyUI, local weights. | VecShape pack needs 9.9 GB weights; Direct3D pack needs 8.5 GB plus gated DINOv3. Upstream measured 41 minutes at 1024 on an M2 Pro 32 GB. |
| [dgrauet/VecShape-mlx](https://github.com/dgrauet/VecShape-mlx) | 0 | MIT | MLX port of VecShape, with disk-streaming low-RAM mode. | Python API. | About 19 minutes per image on M2 Pro 32 GB at full settings; seeds differ from PyTorch triangles. |

Other current generators, hosted or mixed: Hunyuan3D 3.6 (2M-face watertight, AutoUV, PBR, TokenHub), Seed3D 3.0 (part refinement and 8K PBR claims), Hi3D v3.0, Meshy 7.5 and Hyper3D Rodin Gen-2.5. They are closed or hosted, and their rigs remain drafts. No verifiable Wiz3D image-to-3D generator was found.

## 2. Character authoring, faces, hands and rigging

| Repo or tool | Stars | Licence | What it does | Agent fit | Limits and evidence |
| --- | ---: | --- | --- | --- | --- |
| [azakhary/humanoit](https://github.com/azakhary/humanoit) | 7,594 | MIT code only; assets separate | Browser editor with landmark face sculpting, hand sizing, strand hair grooming, 2D pattern garments with cloth drape, animation clips, GLB export and local MCP server. | MCP, skill doc, browser UI, Companion helper. | Ten days old at review. Needs a private character pack. Models and many finishing assets restrict commercial use or redistribution. Desktop Chrome or Edge only. |
| [hyz317/HairDeck](https://github.com/hyz317/HairDeck) | 1,371 | Apache-2.0 | One image → stylised hair cards with UVs and colour, spring-bone chains and skinning; GLB and VRM export. | Python scripts and Gradio; ComfyUI port; HF Space. | Card hair only. Gated SAM 3 and DINOv3 dependencies. Open issues mention internal strand geometry. Works on CUDA, Windows, Apple MPS and ROCm. |
| [makehumancommunity/mpfb2](https://github.com/makehumancommunity/mpfb2) | 935 | GPL-style add-on; CC0 and CC-BY assets | Blender-native MakeHuman character base with editable topology, fingers, face and clothes. | Python/Blender API (`HumanService`). | Base bodies look generic until sculpted and dressed; not a one-click anime style. |
| [facebookresearch/MHR](https://github.com/facebookresearch/MHR) | 956 | Apache-2.0 | Parametric full-body human with hands, face blendshapes, 7 LODs, pose correctives and glTF export. | pip package, Python, PyTorch. | Not a generator. Needs fitting or driving. Underpins part of Humanoit. |
| [VAST-AI-Research/SkinTokens](https://github.com/VAST-AI-Research/SkinTokens) | 924 | MIT | Unified autoregressive skeleton and skin-weight prediction from one mesh. | CLI, Gradio, HF Space. | About 14 GB NVIDIA VRAM. Finger quality varies; verify joints and weights after export. |
| [VAST-AI-Research/UniRig](https://github.com/VAST-AI-Research/UniRig) | 2,823 | MIT | SIGGRAPH 2025 skeleton and skinning prediction from a mesh. | CLI, Gradio, ComfyUI wrappers. | Older than SkinTokens. Can miss fingers and needs deformation tests. |
| [WASasquatch/was-node-suite-comfyui](https://github.com/WASasquatch/was-node-suite-comfyui) | 1,929 | MIT | ComfyUI nodes including `Character Rig` and `Character Springs`: VRM skeleton, fingers, hair and skirt chains with colliders. | ComfyUI graph and API. | Parts need labels such as `skirt`, `cape` or `hair`. Fits evenly spaced bones to fused fingers, which does not fix fused geometry. Independent quality reports are thin. |
| [saturday06/VRM-Addon-for-Blender](https://github.com/saturday06/VRM-Addon-for-Blender) | 1,790 | MIT | VRM 1.0 import and export, humanoid mapping, spring bones, expressions and look-at. | Blender Python and UI. | Requires a proper humanoid base; no authoring magic. Blender 2.93 to 5.3. |
| [pixiv/three-vrm](https://github.com/pixiv/three-vrm) | 2,413 | MIT | VRM runtime for three.js, including spring bones, expressions and humanoid control. | npm library. | VRM end of the pipeline; use openClothSim when skirts need draping. |
| [nanocle/Charakuru](https://github.com/nanocle/Charakuru) | 3,921 | Custom source-available; no redistribution | Seven-step agent kit for one illustration → VRM 1.0: eight views, split head and body, rig, sway parts, expressions, test. | Local app plus Claude Code/Codex skills. | Generator depends on Tripo. Kit cannot be redistributed or embedded. Borrow the workflow: eight views, body/head split, donor weight transfer, spring colliders, 26-key expression map. |

## 3. Secondary motion and collision

| Repo or tool | Stars | Licence | What it solves | Agent fit | Limits and evidence |
| --- | ---: | --- | --- | --- | --- |
| [ig-shadow-walker/openClothSim](https://github.com/ig-shadow-walker/openClothSim) | 39 | Apache-2.0 | Real-time cloth follow on any skinned skirt, robe, cape or coat in three.js, Unity and Unreal. Handles track cloth; bone hulls and hand probes collide. | three.js `createCloth` and `step(delta)`; Unity git package; Unreal plugin. | Released 22 Dec 2026, so independent field reports are absent. Local check: the three.js test suite passed 35/35 tests with a 30 s timeout; two high-knee tests exceeded the default 5 s timeout on this M1. Needs skinned garment and recognisable bone names. No self-collision or between-garment collision. Morph targets ignored. 2.2 to 5.3 ms per frame on M4 Pro benchmarks. |
| [uemegu/AnimeVRM.engine](https://github.com/uemegu/AnimeVRM.engine) | 0 | None surfaced; source-available | three.js skirt and dress cloth for VRM and bone-less generated parts. | TypeScript `createVrmGarments` or `SkinnedCloth.create`. | Tiny single-author project, Japanese docs. Check licence before shipping. |
| [pafuhana1213/KawaiiPhysics](https://github.com/pafuhana1213/KawaiiPhysics) | 3,539 | MIT | Unreal bone physics for anime hair, skirts and accessories, with reference bones. | Unreal plugin, C++ and Blueprint. | Pseudo-physics, no true draping. Leg reference bones and colliders still needed. UE 5.3 to 5.9. |
| [st-tech/ppf-contact-solver](https://github.com/st-tech/ppf-contact-solver) | 4,684 | Apache-2.0 | Offline GPU shell, rod and rigid contact simulation with penetration-free guarantee. | CLI, Python API, Blender add-on. | Slow and offline on non-CUDA; authors call it research-grade. Not a browser runtime. |
| [VRM SpringBone spec](https://github.com/vrm-c/vrm-specification/tree/master/specification/VRMC_springBone-1.0) and UniVRM | 3,457 (UniVRM) | MIT | Portable spring chains with sphere and capsule colliders for hair, ribbons and light cloth. | Runtime inside VRM viewers, Unity and three-vrm. | Spring only. Skirt sitting poses need colliders and tuned reference bones. |
| TailorRig (paper and dataset) | n/a | Code not released; dataset academic terms | Generates garment auxiliary bones and skinning from labels on a humanoid template. | Watch only. | `Tencent/TailorRig` returned 404 on 25 Dec 2026. Dataset is on Hugging Face. Do not build a pipeline on unavailable code. |

## 4. Retopology, texture and mesh operations

| Repo or tool | Stars | Licence | What it does | Agent fit | Limits and evidence |
| --- | ---: | --- | --- | --- | --- |
| [huxingyi/autoremesher](https://github.com/huxingyi/autoremesher) | 3,825 | MIT | Automatic quad remeshing of dense triangle meshes. | CLI engine and desktop; Blender bridge separately. | Drops UVs, textures and colour. Bake or transfer after remeshing. Slow on multi-million meshes. |
| [donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | 2,209 | MIT | glTF SDK and CLI: inspect, prune, simplify, compress, repair. | CLI and JavaScript API. | `simplify` is not attribute-weighted at review; one test stalled near 36k triangles on a textured TRELLIS.2 asset. |
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) | 9,659 | MIT | Mesh simplification and compression, including `gltfpack`. | CLI and C/C++ library. | Simplification does not invent UVs or preserve painted regions by itself. Bake before heavy reduction. |
| [jpcy/xatlas](https://github.com/jpcy/xatlas) | 2,669 | MIT | UV atlas generation. | C++ library and bindings. | Low-level; no Blender or glTF pipeline by itself. |
| [Supra-3D/SUPRA-Tex](https://github.com/Supra-3D/SUPRA-Tex) | 1,119 | MIT plus third-party terms | Super-aligned PBR texture generation from meshes and images. Ships an agent skill. | Linux CLI; HF Space. | Linux and CUDA 12.4 only. New and heavy install. |
| [the3dai.com Vertex Color to Texture](https://the3dai.com/vertex-color-to-texture) | n/a | Hosted browser tool | Bakes PLY, OBJ or GLB vertex colours into a 1K to 4K base-colour atlas. | Manual browser use, no public API. | Unwrap limit around 600k triangles; useful rescue, not an automated pipeline. |
| [visualbruno/ComfyUI-VecShape](https://github.com/visualbruno/ComfyUI-VecShape) | 10 | MIT | Native ComfyUI mesh node for VecShape. | ComfyUI. | Small community pack. |
| [Mstafa-awad/VecShape-ComfyUI-nodes](https://github.com/Mstafa-awad/VecShape-ComfyUI-nodes) | 6 | MIT | INT8 VecShape for 8 GB cards; replaces FlashVDM-derived parts. | ComfyUI. | Small author-run project; no independent benchmark beyond its README. |
| [Mstafa-awad/UltraTex-ComfyUI-nodes](https://github.com/Mstafa-awad/UltraTex-ComfyUI-nodes) | 33 | GPL-3.0 | Multi-view texture projection nodes used by the PixelArtistry pack. | ComfyUI. | Model weights carry FLUX non-commercial terms. |
| [Mstafa-awad/WTiVo-WatertightVoxel-ComfyuiNode](https://github.com/Mstafa-awad/WTiVo-WatertightVoxel-ComfyuiNode) | 20 | GPL-3.0 | Watertight voxel remesh cleanup before refinement. | ComfyUI; Windows binaries for newer cards. | Cleanup before refine costs some detail; on hard-surface raw mesh can stay sharper. |

New colour-aware Blender add-ons seen in research but not recommended as automated picks yet: Quadify Base (free since 23 Sep 2026), NexTopo 1.2.0 (free edition, Bake tab), and B-remesh 0.26.0 (Windows-only beta, transfers colour and UV). All are GUI panels, lack documented batch APIs and have little independent user evidence.

## 5. Named repos with evidence notes

### Lace Glove WebGPU

[Qwinty/lace-glove-webgpu](https://github.com/Qwinty/lace-glove-webgpu), 17 stars, MIT, pushed 23 Dec 2026. A Three.js 0.188 WebGPU scene of a lace-gloved hand and pearl ring, 445,295 triangles, 24 keyframes, 4K procedural lace, 30,000 loose fibres, SDF-fitted hand geometry, PBD cloth and Cycles-baked light. The README describes 16.5 hours and 38 critic rounds by Claude Opus 5.6. Its own experiment log scores rounds between 6.5 and 7.5 out of 10 against a 9 pass bar, and the final round lost its blind A/B. Borrow the silhouette fitting, millimetre measurements, deterministic capture hooks, fresh-critic critique and rollback. Do not treat it as a reusable humanoid generator.

### Charakuru

[nanocle/Charakuru](https://github.com/nanocle/Charakuru), 3,921 stars, v2.0.0 released 6 Dec 2026 with 18,214 downloads, custom source-available licence. A local app plus skills that turn one full-body image into a VRM 1.0 avatar in seven reviewed steps. Its workflow is the strongest public model for agent-driven character production. Its generator is Tripo, its licence forbids redistribution, and open issues include donor weight-transfer failures and armpit or head weight bleed. Borrow the process and checklists, not the package.
## 9. Notes from the schoolgirl-v2 run

- Kimodo, schoolgirl-v2 run: `llm-serve` gcp-l4 recipe, `/v1/animations/generations` mode `generate`, 180 frames at 30 fps in 18 s on an L4. Seed 23 text prompt produced a usable relaxed walk. The adapter retargeted the 22-bone rig through an explicit bone map; output GLB actions needed a +1 frame shift to fit frames 1 to 144.
- TRELLIS-2 raw vertex colour: the 5M-triangle A-pose GLB (2.4M vertices, COLOR_0 linear) is a free 360-degree colour source for baking, not just a coarse geometry input. It needs linear-to-sRGB conversion and colour calibration to front art.
- xatlas Python 0.0.11 worked inside Blender 5.3 Python 3.13 when the venv site-packages path was appended. 615 charts, 72k vertices, 2048 atlas; UVs use top-left origin so flip v for Blender.
- GEM-X was not used; Kimodo was enough for a text-described walk.
