---
name: animation-mastery
description: "End-to-end 3D and 2D animation workflow built on first-principles proxy decomposition: isolate context, build a concept-to-video motion bible, match the camera first, animate simple color-coded primitive proxies until timing, arcs, contact, and silhouette pass review, then transfer and bake the motion onto the hero rig with physics, look-dev, and QA. Use for character, creature, mechanical, non-humanoid, camera, or gameplay animation, video-to-3D motion extraction, rigging stress tests, animation critique, or orchestration across Blender/Baku, image/video/3D/motion models (Kimodo, GEM-X, LTX-2.5, Ideogram, Dust-9B, Trellis-2), FilmCraft/EffectCraft, and Mockup Studio."
---

# Animation Mastery

Direct animation of complex skinned meshes fails reliably under AI control: joint couplings hide errors, non-humanoid anatomy breaks off-the-shelf trackers, and fixing one bone breaks ten others. This skill fixes the shape of the problem. Break any subject into simple, color-coded geometric proxies first, animate and verify the proxy against a shot-by-shot reference until timing, arcs, ground contact, and silhouette hold up, then transfer and bake that verified motion onto the real rig.

## Modes of use

- **Standalone (no 3D tool open):** Produce shot breakdowns, motion bibles, timing and spacing charts, keyframe beat tables, proxy decomposition specs, math curves (`scripts/anim_math.py`), and frame-by-frame critiques of renders or video.
- **Blender / Baku (`ba`, Blender 5.3 headless):** Build color-coded proxy rigs, match cameras with `ba.camera.fit`, key slotted actions in Psychoscript, bake constraints to visual keys, run `spatial.clearance` and `scene.lint`, generate split-screen contact sheets with `render.contact_sheet`, and solve coupled cloth/soft-body/rigid/fluid reactions. Fall back to plain Blender (`/Applications/Blender.app/Contents/MacOS/Blender`) when Baku is unavailable.
- **Image, video, 3D, and motion models (`llm-serve` and cloud tools):** Generate concept plates and per-part textures (`ideogram-4-6-dev`, `sense-nova-u1-6`, Nano Banana), continuous motion-bible videos (`ltx-2-5`, Muse Video 2.0, Gemini video), part-split 3D meshes (`dust-9b` for multi-part non-humanoids, `trellis-2` for humanoids; or Rodin Gen-2.5 / Tripo / Meshy), text-to-motion (`kimodo`), video-to-motion SOMA-77 (`gem-x`), and synced audio (`moss-soundeffect-2`, `ace-step-1-5`, `tts-qwen3`, `tts-kokoro`).
- **2D, VFX, editing, and visual review:** Assemble sequences and motion graphics with `filmcraft-cli`, `effectcraft-cli`, `photocraft-cli`, `vectorcraft-cli`, `ffmpeg`, or `ba edit`. Publish visual candidates, split-screen comparisons, and revision packets with `mockup` (Mockup Studio). In `speed-walk`, integrate with `tools/anim/*`, Motion Studio, and `bake_anim_vat.js`.

## Workflow

Run these stages in order. Do not skip a gate or dump the whole shot into one prompt.

1. **Isolate context by domain.** Keep a thin orchestrator thread and separate worker threads (or subagents) for Images, Video, 3D Models, Animation and Camera, Environment, Logic and Physics, and Optimization. Pass compact artifact specs between them so long context histories never compact away earlier constraints.
2. **Build the concept and motion bible.** Generate 4 concept variations per round until silhouette and material language lock. Turn the accepted plate into a continuous shot-by-shot reference video that spells out exact acting beats, gaze shifts, pauses, locomotion switches (for example walk failing into a quadruped crawl), and camera intent. That video governs animation, camera, layout, lighting, VFX timing, and sound.
3. **Split articulated and detachable assets into parts before 3D generation.** Generate humanoid meshes in T-pose or 45-degree A-pose so limbs never fuse. For mechanical, hinged, or detachable subjects (jaws with popping teeth, trolleys, doors, robots), generate a separate reference image and a separate 3D mesh for each part, then reassemble in Blender/Baku. Monolithic meshes lose texel density, look plastic, and cannot separate or articulate.
4. **Graybox the environment first.** Block out rooms, corridors, doors, props, and floor planes with simple boxes and planes to lock real-world scale, sightlines, and collision clearances before spending time on detail dressing.
5. **Match and animate the camera first.** Extract or match camera position, orientation, focal length, and cut timing frame-by-frame against the reference video before animating the hero subject. Judge silhouettes and screen-space arcs through the real frustum.
6. **Rig every moving part and stress-test before shooting.** Attach clean bone chains, IK targets/poles, Spline IK curves, or rigid hinges to every moving part. Run extreme-pose stress tests (multi-angle contact sheet plus `scene.lint` with `rig: true`) to catch weight bleed, jaw/collar clipping, inverted knees, and bad pole vectors before animating a real shot.
7. **Build the color-coded primitive proxy rig.** Construct a lightweight blockout puppet using spheres, boxes, capsules, and cylinders with exact matching pivot points, segment lengths, rest axes, and approximate mass volumes. Assign a distinct flat color to every segment (separate left vs right, upper vs lower, individual spine/neck segments, upper vs lower jaw, detachable parts) so any axis flip, swap, or intersection shows up instantly in a wireframe or workbench render.
8. **Animate the proxy and verify in split screen.** Use the best extractor for the anatomy:
   - Humanoids: `gem-x` (SOMA-77) or MediaPipe from video, or `kimodo` from text, cleaned and locked to floor contacts.
   - Stylized, serpentine, mechanical, or multi-part creatures: skip human pose trackers; block keyframes directly on the color-coded proxy against reference frames (pose-to-pose first for storytelling extremes, then breakdowns, arcs, overlap, and secondary spring motion).
   - Render `Reference | Blockout` split screens and multi-angle sheets (`Hero`, `Macro`, `Side`, `Ground Contact`). Fix timing, weight, arcs, anticipation, follow-through, ground clearance, and intersections on the proxy only.
9. **Transfer, bake, and verify on the hero rig.** Drive the hero rig from the validated proxy (`COPY_TRANSFORMS`, `COPY_ROTATION`, IK target/pole transfer, `SPLINE_IK` with Rotation Minimizing / Bishop frames, or rigid-part parenting). Bake to visual keys, clear live transfer constraints, check quaternion continuity, edge strain, fold-overs, self-crossings, and foot skate. Render `Blockout | Hero Rig` split screens. Trigger coupled physics (splashes, cloth, soft body, rigid debris) and SFX from exact measured contact frames.
10. **Dress, look-dev, optimize, and test.** Replace graybox geometry with beveled, textured assets; run the look-dev checklist (roughness response, indirect lighting, contact shadows, bloom, fog, exposure); add gameplay telegraph windows (1 to 2 s anticipation before enemy strikes) and varied cadence; implement LODs and compressed textures (or VAT baking for crowds); profile and playtest at target FPS.

## High-bandwidth feedback rule

When more than 3 defects appear in a render or clip, batch them instead of fixing one at a time. Use a cursor-annotated screen recording with voiceover, timestamped frame references, or Mockup Studio pin annotations so the next pass resolves all coupled defects together.

## When a tool refuses or underperforms

Do not stall on a single model. Compare generators side by side on the same input (for example Rodin Gen-2.5 vs Tripo vs Meshy, or `dust-9b` vs `trellis-2`) and swap models or fall back cleanly if a model refuses a safe game-asset task or produces weak geometry.

## Reference library

Read only the file that matches the current task:

- `references/proxy-first-transfer.md`: Why direct rig animation fails, the color-coded proxy archetype library (humanoid, toddler, quadruped/crawl transition, serpentine/Spline IK, hinged/detachable mechanical, swarm, viewmodel, camera), transfer/baking math (rest deltas, quaternion continuity, analytic two-bone IK, Rotation Minimizing Frames), and Baku Psychoscript + `bpy` templates.
- `references/principles-and-motion-math.md`: The 12 animation principles as executable numbers, timing/spacing charts at 24/30/60 fps, volume-preserving squash/stretch, critically damped `SmoothDamp` and underdamped springs, camera trauma shake, and the empirical defect taxonomy with thresholds.
- `references/video-and-camera-extraction.md`: Writing shot-by-shot video motion-bible prompts, routing between `gem-x`, `kimodo`, MediaPipe, and proxy keyframing, monocular camera extraction (MegaSaM, VGGT, COLMAP/GLOMAP, optical flow, `ba.camera.fit`), and the split-screen / video-feedback critique protocol.
- `references/tool-orchestration.md`: Multi-chat/worker context-isolation architecture, artifact contracts, exact CLI recipes for every reachable tool on this machine (Baku 5.3 traps, plain Blender, `llm-serve`, Craft CLIs, `ffmpeg`, `mockup`, Speed Walk toolkit), and 3D generator comparison.
- `references/lookdev-physics-and-optimization.md`: The verbatim UE5 Realism Checklist mapped to Blender/Baku and Unity URP, bevel/roughness dressing, contact-frame reactive physics (`ba.fluid.solve`, `cloth`, `softbody`, `rigid`), gameplay telegraphs, and optimization/profiling gates.
- `references/video-case-study.md`: Forensic breakdown of the source video (`d69bUha9C_o`, Bad Decisions Studio, 25:18, 2026-12-21) with timestamps, all three creature solutions, failure lessons, and captured visual checklists.
- `scripts/anim_math.py`: Stdlib CLI/module for squash/stretch factors, `SmoothDamp` curves, Bishop/Rotation-Minimizing Frames along 3D polylines, quaternion sign-continuity fixing, angular velocity spike detection, and easing/spacing tables.
