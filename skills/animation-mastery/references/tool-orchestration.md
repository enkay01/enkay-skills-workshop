# Tool orchestration and context isolation

## 1. Multi-worker context isolation architecture

Long monolithic chats compact old context and quietly drop constraints (exact bone dimensions, T-pose rules, palette, approved camera path). Split animation/3D productions into isolated roles coordinated by a thin **Master / Orchestrator**:

| Worker / thread | Owns | Explicit output contract handed downstream |
| --- | --- | --- |
| **Master (Orchestrator)** | Scope, gate reviews, cross-stage conflicts, acceptance | Brief per stage + pass/fail decisions |
| **Images** | Concept art, orthographic turnarounds, per-part images, keyframes | Approved PNG plates + style/palette contract |
| **Video** | Continuous motion-bible clips from approved plates | Reference MP4 + timestamped acting/contact beat table |
| **3D Models** | Reference prep, coarse mesh, refiner cascade, part-split generation, retopo, UVs, colour bake, LODs, reassembly | Raw source + render LOD + runtime GLB/VRM + `glb_audit.py` report + close-up pairs |
| **Animation & Camera** | Environment graybox, camera solve, rig + stress test, color-coded proxy animation, transfer/bake | Verified camera & hero actions + split-screen contact sheets + `scene.lint`/`clearance` receipts |
| **Environment & Look-Dev** | Final dressed props, bevels, PBR roughness/normals, lighting, fog, post | Dressed scene + Reference vs Final comparison sheet |
| **Logic & Physics** | Gameplay state machines, telegraphs, AI variation, impact-coupled fluid/cloth/rigid/SFX | Tested triggers + contact-synced physics caches |
| **Optimization** | LODs, texture compression, VAT baking, FPS profiling, playtest fixes | Target-FPS report + before/after frame timings |

**Small-step gate rule:** Never tell an agent "build the whole animated scene at once." Complete one stage, render side-by-side comparison evidence, verify, then advance.

**Multi-model fallback rule:** If a model refuses a safe game/animation asset or produces weak geometry on a specific subtask (as seen when one LLM refused to model a stylized game shotgun while another built it cleanly), route that subtask to an alternate model or tool immediately.

## 2. Reachable tool matrix on this machine

### 3D, rigging, animation, physics, and rendering

- **Baku (`ba` CLI, v0.7.5) — primary headless Blender 5.3 engine.**
  - Warm named session per task (`ba --session <name>`), Psychoscript (JavaScript with `D = bpy.data`, `C = bpy.context`; no Python inside `script.run`).
  - Parallel independent shots/fixes: share one `BAKU_RUNTIME_DIR`, use distinct `--session NAME`, scratch dirs, and outputs.
  - Core commands: `session.open`, `session.reset`, `scene.inspect`, `spatial.clearance`, `spatial.section`, `scene.overlaps`, `scene.lint`, `camera.project`, `camera.fit`, `render.frame`, `render.contact_sheet`, `render.sequence --background`, `job.wait`, `export.glb`, `bake.maps`, `rigid.solve`, `cloth.solve`, `softbody.solve`, `fluid.solve`, `edit conform/apply/build/verify/sheet`.
  - **Blender 5.x / Baku traps to avoid:**
    - Slotted actions: no `act.fcurves`. Read curves at `act.layers.get(0).strips.get(0).channelbag(act.slots.get(0)).fcurves`. Create curves with `action.fcurve_ensure_for_datablock(ob, 'location', {index: 2})`.
    - Bulk keys: `fc.keyframe_points.foreach_set('co', co)` then `fc.update()`. Custom Bezier handles survive `update()` only when handle types are `FREE`.
    - Visibility animation: key `hide_render` (and `hide_viewport`), never zero scale.
    - Animated shader values in EEVEE: never key a shader Value node (triggers 30–60 s shader recompiles). Key a **float** scene property (`C.scene['pulse'] = 0.5`) and read it via a `ShaderNodeAttribute` (`attribute_type = 'VIEW_LAYER'`).
    - Keyed `motion_blur_shutter`: iterate `C.scene.frame_set(N); await ba.render.frame(...)` per frame.
    - Rollback: failed `script.run` calls roll back scene edits and `fs.write` atomically; put `session.save` last after edits.
    - Always run `ba --session <name> session.shutdown` when finished to free GPU memory.
- **Plain Blender fallback:** `/Applications/Blender.app/Contents/MacOS/Blender` (`--background scene.blend --python script.py`). Use only when Baku is unavailable or a Python-only Blender add-on is required.

### AI generation and extraction via `llm-serve`

Check availability first with `llm-serve status all` (or `llm-serve status gcp-l4`). Start with `llm-serve up <target> --model <model>` and switch with `llm-serve swap <target> <model> --preload-if-missing`. Targets: `colab-t4`, `colab-l4` (24 GB), `colab-g4` (RTX PRO 6000 96 GB), `gcp-l4` (24 GB), `gcp-a100` (40 GB), `gcp-g4` (96 GB).

| Task | Model ID | Engine / min VRAM | Notes |
| --- | --- | --- | --- |
| Text -> 3D skeletal motion | `kimodo` | `kimodo` / 2 GiB | Outputs 30 fps SOMA-77 motion; supports keyframe/waypoint constraints |
| Video -> 3D skeletal motion | `gem-x` | `gem-x` / 12 GiB | World-grounded SOMA-77 from monocular video (`POST /v1/video/pose`) |
| Concept plates, part images, keyframes | `ideogram-4-6-dev` | `comfyui` / 22 GiB | Per-part textures, turnaround views, start/mid/end keyframes |
| Image generation alternative | `sense-nova-u1-6` | `comfyui` / 22 GiB | Alternate image model for style/iteration checks |
| Text/image -> video + audio | `ltx-2-5` | `comfyui` / 32 GiB | Needs `gcp-a100`, `gcp-g4`, or `colab-g4` (exceeds 24 GB L4) |
| Non-humanoid multi-part 3D mesh | `dust-9b` | `llama` / 12 GiB | Request separate untextured parts for mechanical/props/creatures |
| Humanoid 3D mesh (coarse or direct) | `trellis-2` | `comfyui` / 8 GiB | One option, not the default finished character. Feed a clean A/T-pose image and plan a texture, retopo and rig stage. See `high-fidelity-characters.md`. |
| Vision frame critique | `qwen4-35b-a3b` | `llama` / 20 GiB | Local vision model for automated sheet inspection |
| Synced sound effects | `moss-soundeffect-2` | `moss` / 8 GiB | Contact impacts, footsteps, splashes, monster vocals |
| Music beds | `ace-step-1-5` | `comfyui` / 6 GiB | Adaptive tension/horror/action stems |
| Dialogue / voice | `tts-qwen3` / `tts-kokoro` | `llama` / 2–3 GiB | Character barks and cue lines |

Also available outside `llm-serve`:
- **Built-in `image-generator` subagent** (Nano Banana) for fast concept plates, part reference images, and keyframe boards.
- **Commercial 3D comparison rule** (when using Higgsfield/cloud generators): test candidates side-by-side on the same split-screen before committing.
  - **Hyper3D Rodin Gen-2.5:** Best micro-detail and PBR surface/metal fidelity; heavier polycount, usually needs decimation/retopo and external rigging.
  - **Tripo (2.5 / H-series / P-series):** Fastest drafts and cleanest baseline quad/triangle topology; textures can flatten glossy/metallic materials unless tuned.
  - **Meshy (7 / 7.5):** Strongest built-in end-to-end pipeline (auto-rigging, preset animations, watertight auto-repair).
- **Commercial video reference:** Muse Video 2.0 (Higgsfield) produces 4 to 30 s clips with native audio/dialogue and multi-reference plates (up to 20 images, 5 videos, 5 audio clips).

### High-fidelity character stack beyond llm-serve

As of 25 December 2026, `llm-serve` exposes TRELLIS.2, Kimodo, GEM-X, Dust, image and media models. It does not expose VecShape, Direct3D-V3, HairDeck, openClothSim or the PixelArtistry graphs. Treat that as a local-service gap, not as evidence that TRELLIS.2 is the best character route.

- **Geometry cascade:** VecShape or TRELLIS.2 or Pixal3D coarse mesh → Direct3D-V3 1.1 with a prepared clay or normal image → UltraTex or the 1.1 albedo bake. Run it on a CUDA target through ComfyUI or the upstream CLI. The PixelArtistry pack includes seven ComfyUI workflows and a Windows installer. On Apple Silicon, MLX ports exist but are slow; remote CUDA is the practical route.
- **Authoring and rigging:** HairDeck for hair cards and chains; SkinTokens or UniRig for skeleton and weights; WAS Character Rig and Character Springs in ComfyUI; VRM Add-on for Blender and three-vrm for playback. Humanoit is an early browser authoring surface with an MCP server.
- **Secondary motion:** openClothSim is the runtime cloth layer for skinned skirts, robes and capes in three.js, Unity and Unreal. AnimeVRM.engine cloth is a small three.js alternative for bone-less generated parts. KawaiiPhysics covers Unreal hair and skirts. Blender Cloth and `ba.cloth.solve` remain offline bake tools.
- **Retopo and audit:** `scripts/glb_audit.py` first. Bake vertex colour to an atlas before aggressive decimation; use the generator's low-poly mode for many-island textured assets. AutoRemesher is a quad backup. Full links, licence caveats and limits are in `tool-catalog.md`.

### 2D, VFX, compositing, editing, and visual review

- **`filmcraft-cli`** (MCP: `filmcraft`): Timeline editing, sequences, previews.
- **`effectcraft-cli`** (MCP: `effectcraft`): Keyframed 2D/VFX compositing, motion graphics, overlays, expressions.
- **`photocraft-cli`** (MCP: `photocraft`): Texture cleanup, delighting adjustments, sprite/plate editing.
- **`vectorcraft-cli`** (MCP: `vectorcraft`): Clean vector icons, UI motion assets, timing diagrams.
- **`ffmpeg`**: Fast frame extraction, split-screen `hstack`/`vstack`, tile sheets, optical-flow window slicing.
- **`ba edit`**: Preferred native conform, multi-stem audio mixing (BS.1770-4 / EBU R128 loudness targeting, ducking), and verified H.264/AAC MP4 mastering from Baku renders.
- **`mockup` (Mockup Studio)**: Local visual review studio (`mockup serve <project> --port 4517`). Emit immutable run bundles under `<project>/runs/<assetId>/<generationId>/` with `manifest.json` so humans can pin annotations directly onto animation sheets, split screens, and `.glb` models.

### Speed Walk repository toolkit (when inside `speed-walk`)

When animating Speed Walk characters, reuse the existing repo pipeline directly:

- `tools/anim/rig_contract.json`: 30-bone 45-degree A-pose rig (`CommuterRig`, 21 deform bones mapped 1-to-1 to SOMA-77).
- `tools/anim/extract_pose.py` (`--backend llm-serve-gem-x` or `--backend mediapipe-pose-landmarker-heavy`).
- `tools/anim/render_joint_overlay.py` -> inspect `joint-overlay-sheet.png` before retargeting.
- `tools/anim/clean_motion.py` -> outputs `sw-motion-v1` (stance locks, COM balance, dynamic elbow poles).
- `tools/anim/retarget_to_rig.js` + `tools/anim/baku_pose_lib.js`.
- `tools/anim/verify_animation.js` + `tools/anim/score_disgust.py` (`D <= 10.0`, every component `<= 15.0`) + `tools/anim/check_evidence.py`.
- `tools/anim/studio/serve.py --open`: Interactive browser Motion Studio on top of Baku (both human drag handles and HTTP agent API at `127.0.0.1:8765`).
- `tools/art/layer_garment.js` (`DATA_TRANSFER` dual-quaternion weight transfer, pruned to <=4 normalized influences).
- `tools/art/bake_anim_vat.js` (dynamic UV-split `SWVAT02` crowd VAT baker).

### Standalone Python math helper

Run `python3 <skill-dir>/scripts/anim_math.py --help` (stdlib only, no installs) for:

- `squash`: Volume-preserving `[sx, sy, sz]` factors from primary stretch axis.
- `spring`: Critically damped `SmoothDamp` or underdamped bounce curve over N frames.
- `rmf`: Double-reflection Rotation Minimizing (Bishop) frames along a 3D polyline.
- `fix-quats`: Quaternion sign-continuity repair + angular velocity spike detector.
- `spacing`: Timing/spacing frame chart (`ease-in`, `ease-out`, `ease-in-out`, `overshoot`, `snap`, optional stepping on 1s/2s/3s).
