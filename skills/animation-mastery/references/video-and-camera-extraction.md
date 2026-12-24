# Video motion bibles, extraction, and camera matching

## Part 1: Turning concept art into a motion-bible video

In the source workflow, the reference video is not decoration. It is the single specification for character animation, camera movement, room layout, lighting, roughness, VFX timing, and sound cues.

### Prompt template for a shot-by-shot motion-bible video

Pass the accepted concept image(s) into Muse Video 2.0 (4 to 30 s, native audio/dialogue, up to 20 image references), `ltx-2-5` (on a >=32 GB VRAM target via `llm-serve`), or Gemini video (up to ~10 s from start/mid/end keyframes). Specify every beat in exact order:

```text
[Opening state & camera]
First-person horror view entering through a wooden door into a dim room.
Handheld 28 mm feel, slow push-in toward the metal crib centered ahead.

[Initial pose & sound]
The baby sits inside the crib facing away from camera, sucking its thumb,
quietly crying/whimpering. Shallow wet breath, faint metal mobile creak.

[Turn / reveal beat]
As the door finishes opening, the baby freezes for 0.5 s, pulls its thumb
out of its mouth, slowly snaps its head around 180 degrees over 0.6 s to
stare directly into the lens with wide pale eyes and smeared mouth, and
whispers "Mama."

[Escalation & locomotion switch]
The camera pulls backward smoothly while staying locked on the baby.
The baby grabs the crib rail, unlatches/pushes the side door open, leaps
out onto the wet floor (small water splash on landing), takes two unsteady
bipedal steps trying to walk, realizes it is too slow, drops onto both
hands and both feet, and sprints forward on all fours directly at camera.

[Consistency constraints]
Continuous single take, no cuts, consistent proportions, fixed room layout,
single overhead/window key light matching the reference image, wet concrete
floor reflections reacting to contact.
```

Rules that dramatically improve downstream 3D extraction:

- **One continuous shot per prompt** when matching camera + blocking. Avoid rapid unmotivated jump cuts.
- **Explicit contact events** (thumb leaves mouth, feet hit wet floor, hands plant for crawl, jaw slams shut on floor) give exact keyframes for animation and physics.
- **Explicit locomotion transitions** tell you where IK/FK swaps and center-of-mass drops occur.
- **Request multi-angle reference if needed** (or generate start/mid/end keyframes with `ideogram-4-6-dev` / Nano Banana first) when animating a single game clip rather than a full cinematic.

## Part 2: Routing motion extraction by anatomy

Pick the extraction pipeline that actually matches the subject. Do not force a human tracker onto a non-humanoid creature.

| Subject | Best extraction path | Fallback |
| --- | --- | --- |
| Humanoid video (real or crisp AI video) | `llm-serve` `gem-x` (`POST /v1/video/pose`, world-grounded SOMA-77) | Local MediaPipe Pose Landmarker Heavy (`extract_pose.py`), verify `joint-overlay-sheet.png` before retargeting! |
| Humanoid from text description only | `llm-serve` `kimodo` (text-to-motion, 30 fps SOMA-77 with optional end-effector/waypoint constraints) | Keyframe start/mid/end plates -> video -> `gem-x`, or direct proxy blocking |
| Stylized humanoid (extreme head/limb ratios, baby/toddler) | Run `gem-x` or MediaPipe as a rough timing guide ONLY, **never trust raw bone lengths**; retarget normalized joint directions & contact timings onto a proportion-matched color-coded proxy | Direct frame-by-frame pose coding on the proxy rig |
| Serpentine / long neck / tentacle / tail | Extract key frames + optical flow centroid/path -> fit a coarse 3 to 5 control-point NURBS curve -> drive banded proxy capsules via `SPLINE_IK` + Bishop frame twist | Manual keyframe blocking on proxy curve hooks |
| Mechanical / hinged / detachable (dentures, doors, vehicles) | Track rigid bounding silhouette + contact frames -> key discrete proxy boxes/hinges directly in Blender/Baku; measure open/close angle curve and landing impact frames | Pure keyframe curve authoring |
| Swarm sub-actors (teeth with legs, bugs) | Author 1 short clean loop (idle, hop, scurry) on a tiny color-coded proxy, then instance with phase/speed randomization and contact-triggered detachment | Procedural sine hop + spring bounce |

### Always inspect the tracker overlay before retargeting

When using `gem-x` or MediaPipe, always draw labeled tracked joints and limb vectors directly over the sampled reference frames (`joint-overlay-sheet.png`) and inspect the image before solving IK. If the tracker swaps left/right legs, loses an arm behind the torso, or hallucinates depth on a dark frame, fix the tracker window or drop to proxy keyframing immediately — garbage landmarks produce garbage rigs.

## Part 3: Extracting camera animation first

Always lock the camera inside the graybox environment **before** animating the hero character.

### Method A: Fast manual/keyframe + `ba.camera.fit` (best for short stylized/AI shots inside a known blockout)

1. Sample the reference video at a consistent frame step (for example every 6 to 12 frames, plus every cut, speed change, and direction reversal):
   ```sh
   ffmpeg -i ref.mp4 -vf "fps=4" frames/ref_%04d.png
   ```
2. Build the graybox room/corridor with exact relative proportions (door width, ceiling height, crib/prop position).
3. Estimate initial focal length (typical horror/FPS handheld: `20–28 mm` full-frame equiv; standard cinematic: `35–50 mm`; tight portrait/tension: `75–85 mm`).
4. Place landmark pairs (pixel `(u, v)` in the reference frame -> known 3D corner/vertex in the graybox) and solve exact pose + lens using Baku:
   ```js
   await ba.camera.fit({
     points: [
       {pixel: [310, 120], world: [-1.2, 2.5, 2.4]},
       {pixel: [310, 620], world: [-1.2, 2.5, 0.0]},
       {pixel: [940, 210], world: [1.5, 3.8, 1.8]},
       {pixel: [940, 590], world: [1.5, 3.8, 0.0]},
     ],
     solve: 'pose_lens',
     apply: true,
   });
   ```
5. Or refine against the current render directly with `ba.camera.fit({reference: '/abs/ref_0001.png', render: '/abs/cur_0001.png', solve: 'pose_lens'})` and always **visually inspect the overlay** (never trust `rms_px` alone).
6. Repeat at key camera beats, key `location`, `rotation_euler`, and `lens` in a slotted action with smooth Bezier tangents, then inspect `Reference | Graybox Cam` split screens across the whole shot.

### Method B: Automated monocular video-to-camera tracking (best for complex moving/casual footage)

Traditional feature trackers (vanilla Blender motion tracker) fail on low-parallax pans, moving subjects, and motion blur. Modern pipeline options:

1. **Adaptive frame extraction (optical flow):** Sample frames only when dense optical flow shows meaningful camera translation/parallax; skip blurry or redundant static frames.
2. **Deep visual SLAM / feed-forward 3D:**
   - **MegaSaM:** Robust camera pose + focal length + per-frame depth maps on casual/dynamic videos even with moving characters or low parallax.
   - **VGGT (Visual Geometry Grounded Transformers):** Feed-forward dense 3D structure and camera trajectory estimation across frames.
3. **Geometric refinement:** Refine feature tracks with **COLMAP** (or **GLOMAP** global mapper, typically 3 to 5x faster) to lock sparse point clouds and per-frame extrinsics/intrinsics.
4. **Import into Blender/Baku:** Convert solved matrices (watching coordinate conversion: OpenCV `+X right, +Y down, +Z forward` -> Blender `+X right, +Y forward, +Z up`, i.e., flip `Y` and `Z`), set sensor width and focal length, verify background video overlay matches exact frame rate and start frame.

### Method C: Focal-length sanity check from vanishing points

When a room has perpendicular straight lines (walls, floor tiles, door frames):

- Two orthogonal horizontal vanishing points (`VP1`, `VP2`) and principal point `c = (w/2, h/2)` constrain focal length in pixels: `f_px = sqrt(-dot(VP1 - c, VP2 - c))`.
- Convert to 35 mm-equivalent focal length: `lens_mm = f_px * (36 / width_px)`.
- Always verify vertical lines tilt consistently with camera pitch and never ship an accidental extreme wide-angle (`<14 mm`) on an interior unless intended.

## Part 4: High-bandwidth critique and split-screen protocol

### Standard comparison views

Always render side-by-side sheets rather than isolated beauty frames:

1. **`Reference | Graybox Blockout`** (verifies room scale, prop layout, sightlines, and camera path).
2. **`Reference | Animated Proxy`** (verifies timing, silhouettes, arcs, gaze, weight, and contact beats).
3. **`Animated Proxy | Hero Rig`** (verifies transfer fidelity, skinning, clipping, and secondary motion).
4. **`Reference | Final Dressed Shot`** (verifies lighting, roughness, bevels, shadows, fog, bloom, and mood).

### Batching complex feedback (video / cursor-annotated review)

Text notes saying "fix the hand, also the neck looks weird" cause whack-a-mole loops. When reviewing a complex shot:

1. Collect every defect across the entire clip into **one timestamped list** (frame number, screen region, measured error, exact target state).
2. If a human is reviewing, prefer a **cursor-annotated screen recording with voiceover** pointing directly at each issue across the playback timeline — or pin annotations in **Mockup Studio** (`mockup serve <project> --port 4517`).
3. Fix the **root-cause layer first** (camera -> root/COM -> contact feet/hands -> spine/neck -> head/gaze -> secondary -> skinning -> lighting), never paint over a root timing bug with secondary motion.
4. Re-render the exact same comparison views and verify zero regressions on previously passing frames.

### Quick `ffmpeg` utilities for reference analysis

```sh
# Side-by-side split screen (reference left, render right)
ffmpeg -i ref.mp4 -i render.mp4 -filter_complex "[0:v]scale=640:360[a];[1:v]scale=640:360[b];[a][b]hstack=inputs=2" -y split.mp4

# Contact sheet of 16 evenly spaced frames across a clip (adjust fps = 16 / duration_sec)
ffmpeg -i ref.mp4 -vf "fps=1.6,scale=480:-1,tile=4x4" -frames:v 1 -y ref_sheet.png

# Frame-by-frame PNG dump for a specific problem window (seconds 15.5 to 17.0)
ffmpeg -ss 15.5 -to 17.0 -i ref.mp4 -vf "fps=12" window/f_%04d.png
```
