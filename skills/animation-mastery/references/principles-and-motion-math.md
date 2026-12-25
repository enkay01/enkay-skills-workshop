# Animation principles and motion math

The classic 12 principles of animation are concrete kinematic rules. Use these numerical definitions, timing charts, and checks instead of vague direction like "make it feel punchier" or "add weight."

## The 12 principles as executable rules

| Principle | Concrete rule / formula | How to check |
| --- | --- | --- |
| Squash and stretch | Preserve volume along the motion axis `y`: `s_x = s_z = 1 / sqrt(s_y)`. Typical range: `0.85..1.18` (grounded realism), `0.70..1.40` (stylized), `0.55..1.75` (cartoony/horror lunge). Apply only on acceleration, impact, or apex; never stretch uniformly. | Measure volume ratio `s_x * s_y * s_z` stays `1.00 ± 0.02`. |
| Anticipation | Counter-move before every major action. Magnitude: `10%–25%` of the main travel in the opposite direction. Duration: `4–10` frames (snappy attack at 24 fps), `24–48` frames (1–2 s readable horror/boss telegraph at 24 fps). | Verify velocity sign reverses before primary impulse frame. |
| Staging | One focal action per beat. Keep primary silhouette readable against the background (no limb overlapping torso mass during peak pose). | Render flat black silhouette against white or cream; verify the action reads in 0.5 s without textures. |
| Straight ahead vs pose to pose | Use **pose to pose** (keys -> extremes -> breakdowns -> in-betweens) for story beats, attacks, jumps, and tight camera sync. Use **straight ahead** (or physics/springs) for chaos, splashes, whips, hair, swarming teeth, and fire. | Verify key/breakdown list exists before adding dense curves. |
| Follow through and overlapping action | Break limbs and appendages into phase-lagged drivers. Child segment lags parent by `2–5` frames (heavy cloth/neck: `4–8` frames; light hair/antennae: `1–3` frames). Stopping order: root stops first, mid follows, tip overshoots and settles. | Check peak velocity frame indices increase monotonically down the chain (`t_root < t_mid < t_tip`). |
| Slow in and slow out | Never leave linear interpolation on organic motion. Cluster more frames near rest/apex and fewer through mid-swing. Use cubic ease-in/out or critically damped springs; use **snappy linear/fast-out** only for impacts and mechanical stops. | Inspect F-curve tangents: zero accidental flat plateaus mid-arc or linear robotic stops. |
| Arcs | Organic joints trace circular or parabolic arcs, never straight chords between keys. Ballistic jumps obey `z(t) = z0 + vz0*t - 0.5*g*t^2` (`g = 9.81 m/s^2`). | Plot world-space path of head, hips, hands, and feet; verify smooth curvature without zig-zags or straight-line pops. |
| Secondary action | Add supporting motion (breathing, jaw trembling, head tilt, hand twitch, recoil drip) that reinforces the primary beat without competing for the eye. Keep amplitude `<= 25%` of primary action. | Hide secondary layer and verify primary beat still reads; re-enable and verify readability does not drop. |
| Timing and spacing | Frame count encodes weight and intent. Same arc with tight end spacing feels soft and alive; even spacing feels mechanical; abrupt 1–2 frame jump feels violent or uncanny. | Check beat chart table below before blocking. |
| Exaggeration | Push silhouettes, leans, jaw opens, and holds `10%–35%` past photographic average so motion survives 3D foreshortening, fog, and fast camera cuts. | Compare hero pose angle against neutral video frame; push extreme if silhouette reads flat. |
| Solid drawing (3D posing) | Avoid **twinning** (left and right arms/legs mirroring identically on organic characters). Tilt pelvis against shoulders (**contrapposto**), keep lines of action clean, offset keyframe times left vs right by `1–4` frames. | Check angle symmetry and keyframe offset between L and R limbs. |
| Appeal | Asymmetric proportions, readable rhythm (fast-slow-hold-snap), clear emotional intent (curious -> uncanny -> predatory), and intentional pauses (holds of `4–12` frames with subtle living motion, never frozen statues). | Check held frames keep tiny `1–3 mm` or `0.5–2°` breathing/drift ("liveness"). |

## Timing reference tables

At **24 fps** (multiply frame counts by `1.25` for 30 fps, `2.5` for 60 fps):

| Beat | Heavy / giant (boss, mech) | Normal humanoid | Light / frantic (baby crawl, tooth swarm) |
| --- | --- | --- | --- |
| Full walk cycle (2 steps) | `32–48 f` (1.3–2.0 s) | `22–28 f` (0.9–1.2 s) | `10–16 f` (0.4–0.7 s) |
| Anticipation / wind-up | `12–24 f` (plus 1–2 s telegraph) | `5–10 f` | `2–5 f` |
| Strike / lunge / snap | `3–6 f` | `2–4 f` | `1–3 f` |
| Impact hold (hit-stop) | `3–6 f` | `2–4 f` | `1–2 f` |
| Follow-through / settle | `10–20 f` | `6–12 f` | `4–8 f` |
| Head turn / eye lock | `10–18 f` (menacing slow) | `5–9 f` | `2–5 f` (uncanny snap) |
| Jump anticipation -> hang -> land | `10 f -> 18–26 f -> 12 f` | `6 f -> 12–16 f -> 8 f` | `3 f -> 8–12 f -> 5 f` |

Working on **1s / 2s / 3s**:

- **1s** (new pose every frame): fast camera moves, impacts, horror snaps, smooth game locomotion, 60 fps UI/FPS viewmodels.
- **2s** (hold each pose 2 frames at 24 fps = 12 unique poses/s): deliberate stylized animation, stepped horror twitch.
- **Mixed 1s and 2s**: animate eerie/uncanny creatures (for example creepy baby or jaw clack) on **2s** with sudden **1s** snaps on lunges to trigger discomfort.

## Spring-damper math for secondary motion and cameras

These curves are for keyframed springs, bone deserts, cameras and offline simulations. For an exported character, prefer VRM SpringBone, KawaiiPhysics or the engine's spring helper for hair, and openClothSim or runtime cloth for skirts and capes. Hand-keyed sinusoidal sway is a fallback, not the default. See `high-fidelity-characters.md` section 7.

### Critically damped spring (`SmoothDamp`)

Fastest smooth return to target with **zero overshoot**. Ideal for cameras, IK smoothing, torso follow, UI transitions, and recoil recovery.

Continuous ODE (mass `m = 1`, stiffness `k = omega^2`, damping `c = 2 * omega`):

```text
x'' = -k * (x - target) - c * x'
```

Exact frame-rate-independent closed-form step (Thomas Lowe / Unity `SmoothDamp`, Padé approximation for `exp(-omega * dt)`):

```text
omega   = 2 / max(smooth_time, 1e-4)
h       = omega * dt
exp     = 1 / (1 + h + 0.48 * h^2 + 0.235 * h^3)
change  = current - target
temp    = (velocity + omega * change) * dt
new_vel = (velocity - omega * temp) * exp
new_pos = target + (change + temp) * exp
```

Tuning:

- `smooth_time = 0.05–0.12 s`: snappy weapon sway, crisp camera lock, tight hand follow.
- `smooth_time = 0.15–0.30 s`: natural camera follow, pelvis recovery, organic gaze turn.
- `smooth_time = 0.35–0.70 s`: heavy boss inertia, sluggish horror turn, cinematic dolly settle.

### Underdamped spring (overshoot and bounce)

Use for fleshy mass, loose jaw hinges, antennae, long clown necks, dangling props, and spring-loaded teeth.

Define **damping ratio** `zeta` (`0 < zeta < 1` underdamped, `zeta = 1` critical, `zeta > 1` overdamped) and **natural angular frequency** `omega_n = 2 * pi * freq_hz`:

```text
x'' = -omega_n^2 * (x - target) - 2 * zeta * omega_n * x'
```

Use semi-implicit Euler with substeps (`4–8` substeps per frame) or the exact analytic solution in `scripts/anim_math.py`. Quick feel presets:

- Rigid metallic jaw/coil bounce: `freq_hz = 4.0–7.0`, `zeta = 0.25–0.40`
- Heavy flesh / belly / jowl: `freq_hz = 2.0–3.5`, `zeta = 0.35–0.55`
- Long whippy neck / tail tip: `freq_hz = 1.2–2.2`, `zeta = 0.18–0.35`
- Heavy cloth / coat hem: `freq_hz = 1.0–1.8`, `zeta = 0.55–0.80`

### Trauma-based camera shake

Never add random per-frame jitter directly to camera position. Store a scalar `trauma` in `[0, 1]` that rises on impact/steps/shots and decays linearly (`trauma = max(0, trauma - decay * dt)`). Drive amplitude quadratically (or cubically for punchier falloff):

```text
shake = trauma^2   // or trauma^3
offset_angle = max_angle * shake * smooth_noise(t * freq)
offset_pos   = max_pos   * shake * smooth_noise(t * freq + phase)
```

Use smooth value/Perlin noise (never white random noise per frame) so camera shake feels physical and weighty instead of broken.

## Empirical animation defect taxonomy

Check every clip against these objective thresholds before approving:

| Defect | How to detect | Typical threshold | Fix |
| --- | --- | --- | --- |
| Foot skate | Horizontal displacement of planted foot while `z <= contact_thresh` | `< 15 mm` per stance interval | Lock foot world XY during stance; only release at lift-off |
| Floating / sinking | Min sole vertex `z` relative to floor plane during stance | `[-15 mm, +5 mm]` (contact) | Shift root/IK foot to exact surface plane via `ba.spatial.clearance` |
| Knee / elbow pop | Single-frame acceleration spike on joint extension near `100%` reach | Max reach `<= 0.995` (0.9995 authored) | Lower pelvis slightly or clamp IK target distance with soft knee |
| Quaternion flip | Adjacent frame `dot(q[t], q[t-1]) < 0` or >90°/frame jump | 0 flips | Flip sign (`q = -q`) and re-evaluate Euler/quat curves |
| Twist flip (Spline IK) | Sudden roll jump along curve inflection | Smooth `d_roll/ds` | Replace Frenet frame with Bishop/RMF frame or twist-up controllers |
| Dead hold / frozen frame | Zero vertex velocity across `>= 4` consecutive intended living frames | Subtle drift `>= 1–3 mm` (unless deliberate freeze) | Add micro breathing, sway, or eye tremor layer |
| Twinning | Left and right limbs move symmetrically with 0-frame lag | Offset `1–4 f` and asymmetric angle | Offset keys, rotate pelvis/spine asymmetrically |
| Weightless arc | Linear vertical height curve during jump/fall | Parabolic `g = 9.81 m/s^2` fit | Rebuild airborne keys on ballistic parabola with anticipation + squash |
| Interpenetration / clipping | `ba.spatial.clearance` / `ba.scene.overlaps` | `0` unintended crossings (`<= 0.5 mm` seam) | Push pole vectors, adjust proxy timing, fix bone weights |
| Deformation fold-over / strain | `ba.scene.lint({rig: true})` | `0` fold-overs, edge strain `<= 1.35`, area ratio `<= 1.65` | Fix weights (prune to 4 normalized influences), enable preserve volume (dual quaternion) |
| Missing telegraph | Attack hits before player has reaction time | Boss/enemy telegraph `>= 1.0–2.0 s` | Insert readable anticipation hold + audio cue before lunge |
