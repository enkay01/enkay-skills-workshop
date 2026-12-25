# Proxy-first motion design and transfer (scoped)

## When to use this method

Proxy-first is a motion tool, not a character-construction pipeline. Use it when one of these is the bottleneck:

- Standard trackers or retargeters break on non-standard anatomy, such as oversized heads, crawling transitions, serpentine necks, hinged jaws or swarming limbs.
- The movement involves novel coupled kinematics, contact switches or timing you cannot yet judge on the finished rig.
- A camera, silhouette, timing or ground-contact problem must be solved before authoring motion on an expensive rig.
- An approved blockout must be transferred and baked onto an existing hero rig.

Do not use it to decide face, hand, hair or cloth quality. Build or generate the hero identity and surface first; see `high-fidelity-characters.md`. Do not run a proxy for an ordinary walk when a fitting mocap or text-to-motion clip can be retargeted and cleaned.

The method splits a hard motion problem into two parts: motion authoring on a proxy, and deterministic transfer. The four failure modes below explain why that split helps when motion is the bottleneck. They are not evidence that direct rig animation always fails.

## Why a proxy can still help

When an agent tries to pose and keyframe a finished high-poly creature directly against video frames, four failure modes can compound:

1. **Tracker breakdown on non-standard anatomy:** Humanoid pose estimators (MediaPipe, SMPL-based trackers) assume upright two-legged proportions. Oversized heads, crawling transitions, serpentine necks, hinged jaws, and swarming limbs return garbled joints or drop out.
2. **Occluded geometry and ambiguous orientation:** Complex textures, hair, clothing, and dark lighting hide left-right limb swaps, backward elbows, and twisted wrists in rendered checks.
3. **Coupled error gradients:** High-DOF rigs amplify small local angle errors down the kinematic chain. Fixing a shoulder twists the elbow and pushes the hand through the torso, creating fix-1-break-10 loops.
4. **Slow feedback cycles:** Evaluating skinning, subdivision, cloth, and shading on every blocking iteration stalls iteration before timing and silhouette are even right.

When these failure modes dominate, split the motion problem in two:

1. **Motion authoring on a color-coded geometric proxy ("blockout puppet"):** Minimal primitives, zero skinning noise, instant visual read, exact pivot parity with the target rig.
2. **Deterministic transfer and bake onto the hero rig:** Mechanical matrix/constraint transfer of already-verified motion, followed by deformation QA only.

The hero rig still needs a proper mesh, weights and secondary-motion helpers. The proxy does not replace them.

## Color-coding rules

Every proxy segment gets a flat, matte, unlit or studio-lit distinct color so a single frame reveals orientation, swaps, and clipping without zooming in:

| Role | Color convention | Purpose |
| --- | --- | --- |
| Head / tip / focal mass | Pure white or pale gray | Reads gaze direction and silhouette immediately |
| Torso / chest | High-chroma red | Separates primary mass from limbs |
| Pelvis / root block | Purple or indigo | Anchors center of mass and facing |
| Left upper / lower limb | Distinct cool pair (for example cyan thigh, green shin) or warm pair | Makes left-right swaps impossible to miss |
| Right upper / lower limb | Complementary pair or brightness-stepped mirror | Distinguish front/back crosses at a glance |
| Hands / feet | Bright orange or magenta blocks (flat sole!) | Reveals floor penetration, skate, and wrist roll |
| Segmented spine / neck / tail | Alternating two-color bands (for example orange / yellow) | Reveals twist drift, spacing compression, and kinks per segment |
| Hinged / mechanical sub-parts | High-contrast white / gray / slate per rigid assembly | Shows hinge axis alignment, gap, and tooth/part separation |

Rules for building proxies:

- Match **exact world pivot positions**, **segment lengths**, **rest forward/up axes**, and **approximate collision volumes** of the target rig.
- Keep feet as flat-bottomed boxes aligned to `z = 0` so ground contact and toe pitch are unmistakable.
- Add a tiny forward nose/visor wedge or directional stripe on the head and pelvis so yaw and roll read from every angle.

## Proxy archetype library

### 1. Bipedal humanoid (adult and stylized proportions)

- Parts: pelvis box, torso box, chest box, neck cylinder, head sphere (scaled to the concept, for example oversized sphere for a creepy baby or toddler), clavicle bars, upper/lower arm capsules, hand boxes, thigh/shin capsules, flat foot boxes, toe wedges.
- Controls: Root (ground projection), Hips (translation + yaw/pitch/roll), IK feet with forward knee poles, IK/FK switchable arms with rear-outward elbow poles, spine/chest/head FK.
- Common pitfall: Copying adult leg-length ratios onto a stylized character. Measure bone lengths directly from the target rig contract before placing keys.

### 2. Biped-to-quadruped and crawling transitions

- Seen in the source video (baby stands in crib -> jumps out -> attempts bipedal step -> fails -> drops onto hands and knees/feet for a fast crawl).
- Proxy rule: Animate the **center of mass drop** and **weight handoff** first.
  1. Split contact phases cleanly: `biped_stance` -> `airborne_ballistic` -> `impact_squash` -> `failed_step_tilt` -> `hand_plant_transfer` -> `quadruped_gait`.
  2. Switch arms from FK (swinging/balance) to IK (planted floor targets) **over the exact plant frame** (match wrist world transform before raising IK influence from 0 to 1, avoiding pops).
  3. On quadruped crawl, enforce diagonal limb pairing (trot/crawl: L-hand + R-foot vs R-hand + L-foot) or bounding rhythm depending on horror/speed intent, and keep pelvis pitch tilted toward the direction of travel.

### 3. Serpentine, long-neck, tentacle, and tail creatures

- Seen in the source video (ballerina clown with a snake-like neck extending toward the camera).
- Proxy rule: Build alternating-color cylinder/capsule segments (for example 12 to 20 segments) matching the rig's spine/neck bone chain, plus a sphere head at the tip.
- **Driver:** Use a NURBS or Bezier curve with control points hooked to 3 to 5 coarse proxy control empties (`base`, `mid_1`, `mid_2`, `head_approach`, `head`). Drive the bone chain with `SPLINE_IK` (`use_even_divisions = True`, disable unwanted Y-stretch unless cartoon stretch is intentional).
- **Avoid twist flipping (Frenet-Serret bug):** Never orient segments with the raw Frenet-Serret normal, which flips 180 degrees at inflection points (`S`-bends) and straight spans. Use **Rotation Minimizing Frames (Bishop frames)** via the double-reflection method (implemented in `scripts/anim_math.py`) or explicit start/end twist controller interpolation.
- **Traveling wave:** Add secondary slither by evaluating a traveling sine wave perpendicular to the path tangent with amplitude envelope `A(s) = A_base * (s^p)` (zero at neck base so it never tears off the torso, peak near the head/mid-neck):
  `offset(s, t) = A(s) * sin(k * s - omega * t) * normal(s)`

### 4. Mechanical, hinged, and detachable multi-part creatures

- Seen in the source video (giant animated dentures with moving gums, rear metal hinges/springs, and individual teeth that detach, sprout legs, and swarm).
- Proxy rule: Treat every rigid sub-assembly as its own proxy object, NEVER a single skinned lump:
  - Upper jaw block + lower jaw block linked at the **exact rear mechanical hinge axis**.
  - Coil spring / bracket cylinder spanning anchor points via `DAMPED_TRACK` / `STRETCH_TO` (or analytic spring length).
  - Gum margin as a separate optional soft-body or shape-key layer over the rigid jaw core.
  - Detachable parts (individual teeth): author a **dual-ownership handoff** at detachment frame `F_detach`:
    1. Frames `1..F_detach-1`: parented/constrained (`CHILD_OF` influence 1.0) to the jaw proxy.
    2. Frame `F_detach`: record exact evaluated world matrix, key `CHILD_OF` influence dropping `1.0 -> 0.0` (constant or 1-frame step) while keying the detached tooth actor (or rigid body / swarm proxy) at that exact world matrix with inherited linear + angular velocity.
    3. Swap `hide_render` (never scale to 0) if transitioning from static embedded mesh to rigged leg-sprouting swarm mesh.

### 5. First-person viewmodel (arms + weapon/tool)

- Proxy rule: Parent proxy arms and a simple barrel/stock box to a viewmodel root offset from the camera. Keep weapon sway, walk bob, breathing, kick/recoil, and reload arcs on separate additive layers (or separate empty hierarchies) so tuning recoil never corrupts base idle stance.

### 6. Camera proxy

- Model the camera frustum + a simple ground target empty. Solve camera motion on a clean `Loc` + `Aim Target` + `Roll` + `Focal Length` rig before adding handheld noise or trauma shake as a separate post layer.

## Transfer and baking math

### 1. Rest-pose local bone rotation from world delta

In Blender (and Baku Psychoscript), a bone's local `Y` axis runs from head to tail. To point a bone along a validated world direction `d_world` (with optional axial twist `twist_rad`), compensate for both the rig's world transform and any rotation accumulated by the bone's parent:

```text
R_parent_delta = R_parent_pose * inv(R_parent_rest)
R_ref          = R_parent_delta * R_bone_rest
q_world_arc    = shortest_arc(unit(R_ref * Y_hat), unit(inv(R_rig_world) * d_world))
q_local        = inv(quat(R_ref)) * q_world_arc * quat(R_ref) * quat(Y_hat, twist_rad)
```

For world-space proxy-to-bone position targets (like IK feet, IK hands, or hips):

```text
loc_local = inv(R_rig_world * R_bone_rest) * (p_world_target - R_rig_world * p_bone_head_rest)
```

### 2. Quaternion double-cover continuity

Quaternions `q` and `-q` encode the exact same 3D orientation, yet interpolating between them takes the long 360-degree path ("quaternion flip / snap"). After baking or sampling any rotation sequence, always enforce continuity:

```text
if dot(q[t], q[t - 1]) < 0:
    q[t] = -q[t]
```

Use `scripts/anim_math.py fix-quats` to verify and clean exported quaternion tracks.

### 3. Two-bone analytic IK and soft reach clamp

Given chain lengths `L1`, `L2` and target distance `d = |target - root|`:

- Clamp `d` strictly inside `[|L1 - L2| + eps, 0.995 * (L1 + L2)]` (up to `0.9995` for authored frames) so legs never hyperextend into a 1-frame snap ("knee pop") or detach from pelvis.
- Law of cosines for upper-bone angle `alpha` and knee/elbow interior angle `beta`:
  - `cos(alpha) = clamp((L1^2 + d^2 - L2^2) / (2 * L1 * d), -1, 1)`
  - `cos(beta)  = clamp((L1^2 + L2^2 - d^2) / (2 * L1 * L2), -1, 1)`
- **Pole vector stability:** Never leave the pole aligned with the chord `(target - root)`. Compute the bend-plane normal from the proxy segment cross product `(upper_dir × lower_dir)`, project orthogonal to `(target - root)`, normalize, and push the pole out at `0.5 * (L1 + L2)` from the mid-joint.

### 4. Transfer methods by rig type

| Source proxy | Target hero rig | Recommended transfer method |
| --- | --- | --- |
| Matching proxy bones / boxes | Skinned armature (FK bones) | `COPY_ROTATION` (world -> world) + `COPY_LOCATION` on root/hips, then bake visual keys |
| Proxy feet/hands/poles | IK armature | World-space target transfer via `loc_local` formula above, then bake |
| Curve + banded neck/tail capsules | Long bone chain | `SPLINE_IK` on the hero chain targeting the exact validated proxy curve, then bake visual keys |
| Rigid jaw / door / wheel / prop blocks | Multi-part rigid meshes or rigid bones | `COPY_TRANSFORMS` per rigid part, bake visual keys, clear constraints |
| Deforming proxy cage | High-poly organic secondary mesh without clean bone map | `MESH_DEFORM` (closed cage enclosing target) or `SURFACE_DEFORM` (for clothing/accessories clinging to body surface); avoid double-deformation by separating parent chains |

## Baku Psychoscript (Blender 5.3) recipes

### Build a color-coded proxy segment

```js
// In Baku script.run (D = bpy.data, C = bpy.context; no Python)
function makeMat(name, rgba) {
  let m = D.materials.get(name);
  if (!m) {
    m = D.materials.new(name);
    m.use_nodes = true;
    const bsdf = m.node_tree.nodes.get('Principled BSDF');
    bsdf.inputs.get('Base Color').default_value = rgba;
    bsdf.inputs.get('Roughness').default_value = 0.85;
  }
  return m;
}

function makeProxyBox(name, size, location, rgba, parent = null) {
  bpy.ops.mesh.primitive_cube_add({size: 1, location});
  const ob = C.active_object;
  ob.name = name;
  ob.scale = size;
  bpy.ops.object.transform_apply({location: false, rotation: false, scale: true});
  ob.data.materials.append(makeMat(`MAT_${name}`, rgba));
  if (parent) {
    ob.parent = parent;
    ob.matrix_parent_inverse = parent.matrix_world.inverted();
  }
  return ob;
}
```

### Attach transfer constraint and bake Blender 5.3 slotted action

```js
// Bind a hero pose bone to follow a validated proxy object, then bake visual keys
const rig = D.objects.get('HeroRig');
const proxy = D.objects.get('PX_UpperJaw');
const pb = rig.pose.bones.get('Jaw_Upper');
const con = pb.constraints.new('COPY_TRANSFORMS');
con.name = 'TransferFromProxy';
con.target = proxy;

// Bulk-bake visual keys onto a new Blender 5.3 slotted action
rig.animation_data_create();
const act = D.actions.new('JawChomp_Baked');
rig.animation_data.action = act;
const fStart = 1, fEnd = 48;
for (const bone of [pb]) {
  bone.rotation_mode = 'QUATERNION';
  const loc = [], rot = [];
  for (let f = fStart; f <= fEnd; f++) {
    C.scene.frame_set(f);
    C.view_layer.update();
    // Evaluate matrix_basis after constraint via evaluated depsgraph if needed,
    // or use bpy.ops.nla.bake with visual_keying: true, clear_constraints: true
    loc.push(f, bone.location[0], f, bone.location[1], f, bone.location[2]);
  }
}

// Preferred native visual-key bake (captures all constraints cleanly):
for (const o of C.selected_objects) o.select_set(false);
rig.select_set(true);
C.view_layer.objects.active = rig;
bpy.ops.object.mode_set({mode: 'POSE'});
for (const b of rig.pose.bones) b.bone.select = false;
pb.bone.select = true;
bpy.ops.nla.bake({
  frame_start: fStart,
  frame_end: fEnd,
  only_selected: true,
  visual_keying: true,
  clear_constraints: true,
  use_current_action: true,
  bake_types: new Set(['POSE']),
});
bpy.ops.object.mode_set({mode: 'OBJECT'});
```

### Side-by-side `Blockout | Hero Rig` contact sheet (no extra cameras)

```js
await ba.render.contact_sheet({
  path: '/abs/check_transfer.png',
  preset: 'workbench',
  views: [
    {label: 'Blockout F1',  frame: 1,  location: [3.2, -3.5, 1.4], target: [0, 0, 0.9], lens: 45},
    {label: 'Blockout F12', frame: 12, location: [3.2, -3.5, 1.4], target: [0, 0, 0.9], lens: 45},
    {label: 'Blockout F24', frame: 24, location: [3.2, -3.5, 1.4], target: [0, 0, 0.9], lens: 45},
    {label: 'Side F12',     frame: 12, location: [3.8, 0.0, 1.1],  target: [0, 0, 0.9], lens: 50},
  ],
  tile_width: 480,
  tile_height: 360,
});
```

Render two identical sheets (one with proxy collection visible, one with hero collection visible) and tile side-by-side with `ba.render.contact_sheet({images: [...]})` or `ffmpeg` `hstack` to inspect silhouette parity at every beat.

## Plain Blender Python (`bpy`) fallback

When Baku is unavailable, run `/Applications/Blender.app/Contents/MacOS/Blender --background scene.blend --python transfer.py`. The same constraint setup and `bpy.ops.nla.bake(frame_start=..., frame_end=..., only_selected=True, visual_keying=True, clear_constraints=True, bake_types={'POSE'})` call apply. Always keep `frame_set()` followed by `bpy.context.view_layer.update()` when sampling matrices, and keep Blender 5.x slotted action access via `action.layers[0].strips[0].channelbag(action.slots[0]).fcurves`.

## Validation gate before leaving transfer

Do not advance to lighting or rendering until every check passes:

1. `ba.spatial.clearance` reports zero unintended intersections across the whole frame range (check hand-torso, thigh-thigh, jaw-gum, foot-floor, prop-environment).
2. `ba.scene.lint({frames: "1:N", step: 1, rig: true})` shows zero weight-sum mismatches, zero >4-influence vertices, zero fold-overs, zero self-crossings, and acceptable edge strain (`<= 1.35`) and area ratio (`<= 1.65`).
3. Foot sole minimum `z` stays within `[-15 mm, +5 mm]` during planted stance frames and horizontal stance drift ("skate") stays under threshold (for example `< 15 mm` per stance interval).
4. Quaternion continuity passes with zero sign flips or single-frame angular velocity spikes (`scripts/anim_math.py`).
5. Visual `Blockout | Hero Rig` split screen matches silhouette, timing, and contact points at every storytelling keyframe.
