# Source video case study: Bad Decisions Studio (`d69bUha9C_o`)

> **Scope note, December 2026.** This case study is where proxy-first came from. Its evidence applies to novel creature kinematics, coupled parts, camera and contact, which trackers and clip retargeters could not solve. The later schoolgirl arena run showed the limit: a proxy can organise motion, but it cannot repair primitive-built identity, missing anatomy, rigid cloth or a mesh without usable topology. Read this case alongside `high-fidelity-characters.md`. Do not generalise "direct rig animation fails" to every character or standard action.

- **Title:** I Built a Horror Game With AI in 24 Hours
- **Channel:** Bad Decisions Studio (`@badxstudio`, Farhad & Faraz Shababi, plus collaborator Prat)
- **URL:** https://www.youtube.com/watch?v=d69bUha9C_o
- **Uploaded:** 2026-12-21
- **Duration:** 25:18 (1518 s)
- **Engine / stack in video:** Unreal Engine 5, Blender, ChatGPT (GPT 6.3 Astra / Codex) + Claude, Higgsfield MCP (Nano Banana 3 images, Muse Video 2.0 video, Hyper3D Rodin 2.5 / Tripo / Meshy 3D).

## Timeline of key methods and findings

| Time | Stage | What happened and why it mattered |
| --- | --- | --- |
| `00:00–02:44` | Goal & pipeline | Took 3 horror game ideas: concept image -> reference video -> 3D parts -> UE5 playable `.exe` in 24 hours. Rules: AI executes every step, humans direct. |
| `02:45–04:43` | Context isolation | Connected Higgsfield via MCP. Created project `The Final Boss` with a `MASTER` chat overseeing 7 isolated chats: `Images`, `Videos`, `3D Models`, `Animations and Camera`, `Environment`, `Game Logic`, `Optimization`. Explained **why**: token compaction summarizes away early details and ruins consistency, and isolated threads allow clean rerolls of one asset without scrolling thousands of messages. |
| `04:44–07:20` | Concept iteration | Three bosses: (1) Creepy Baby in a crib, (2) Ballerina Clown with a very long snake-like neck, (3) Giant living Dentures with mechanical rear hinge whose teeth pop out, grow legs, and swarm. Generated 4 variations per round (~30 iterations total) using Nano Banana 3 until final silhouettes locked. |
| `07:21–10:00` | Video motion bible | Animated approved concepts with Muse Video 2.0 into continuous shot-by-shot clips spelling out exact acting beats, gaze shifts, sound ("Mama"), crib-door exit, landing, failed bipedal walk, and switch to fast quadruped crawl. |
| `10:00–11:12` | 3D generator test | Tested Tripo, Meshy, and Rodin side-by-side in split screen. Requested **T-pose** for characters. Picked Rodin 2.5, yet single-mesh output still looked **plastic** and **could not detach teeth** because everything was fused into one mesh. |
| `11:12–12:12` | **Part-split 3D fix** | Divided each character into individual parts (for dentures: upper gum, lower gum, individual teeth, metal brackets, coiled springs), generated separate reference images per part, generated each 3D part independently (so geometry and texel resolution were not shared), and reassembled in Blender. Quality jumped sharply and parts could now detach/articulate. |
| `12:13–12:45` | Rig & stress test | Attached bones to every moving part, then ran animation test frames to check whether posing breaks the mesh before attempting shot animation. |
| `12:45–14:26` | Blockout + split screen + video critique | Warned against dumping the whole goal in one prompt (AI rushes and builds "cheap Roblox sticks"). Built simple box/rectangle/sphere room+corridor blockout first. Used **side-by-side split screen** at every gate. Shared a high-bandwidth tip: record a **screen recording with cursor pointing and voiceover** listing 20 defects at once, drop `Feedback.mp4` into Claude, and fix everything in one pass. |
| `14:27–14:55` | Camera animation first | Had the AI analyze the reference video **frame by frame** and recreate the camera animation inside the blockout room first. Succeeded on the first pass (`x_882s.png`: frustum timeline cards laid over the blockout crib room). |
| `14:56–16:11` | **Direct rig animation failure** | Tried naive pose tracking overlay (`05_anim_breakthrough.png` row 1) and direct frame-by-frame keyframing of the complex character rigs. Failed badly across 176 test frames (`f_945s.png`: clown head/jaw/collar distorted and tangled). Fixing one defect broke 10 other things. Non-humanoid jumping teeth and serpentine neck broke mocap entirely. |
| `16:12–16:53` | **First-principles breakthrough** | Inspired by first principles: **decompose every 3D character into simple, color-coded primitive shapes first** (`x_980s.png`, `x_982s.png`, `f_985s.png`: white sphere head, alternating orange/yellow neck segments, red box torso, purple pelvis, cyan thighs, green shins, orange feet; white box jaw halves for dentures; oversized white sphere head + light-blue torso box for baby). Animate the simple blockout puppet first, compare `Blockout | Character rig` side-by-side (`f_992s.png`, `f_998s.png`, `f_1004s.png`), then **transfer the validated motion to the hero rig**. Worked for all three completely different creatures. |
| `16:54–18:52` | Scene dressing + Realism Checklist | Replaced graybox props with final assets matching the reference in split screen. Zoomed in to fix details: beveled sharp crib edges, added rust, fixed wall reflection/roughness and light glow. Flashed the 10-category **UE5 Realism Checklist** (`f_1119s.png`). |
| `18:53–20:22` | Viewmodel + multi-model fallback | Used free MetaHuman arms for POV hands. ChatGPT refused to model a realistic shotgun even when framed as a game asset; switched to **Claude**, which modeled and integrated it cleanly. |
| `20:47–21:48` | Boss AI + reactive physics | Added a 1–2 s telegraph pause before boss attack so the player can escape, plus randomized speed and attack patterns. Added custom **water splash reactions** synced to every landing of the giant dentures on the wet floor. |
| `21:48–24:15` | Optimization + playtest | Added LODs, compressed 4K textures, profiled and fixed frame drops targeting 60 fps, playtested interactively with mouse/keyboard, and fixed bugs one by one. |

## Exact principles extracted beyond the video's surface

The video proved these practices empirically; the other reference docs supply the underlying engineering so an agent executes them deterministically without trial-and-error:

- **Why the proxy puppet works** -> coupled error decoupling, unambiguous color-coded silhouettes, and exact matrix/constraint transfer (`references/proxy-first-transfer.md`).
- **Why the clown neck needs more than a box chain** -> `SPLINE_IK` with Rotation Minimizing (Bishop) frames to prevent Frenet-Serret 180-degree flips (`references/proxy-first-transfer.md`, `scripts/anim_math.py`).
- **Why jumping/crawling needs math, not vibes** -> ballistic arcs, IK/FK plant-frame handoff, volume-preserving squash/stretch, critically damped springs, and timing charts (`references/principles-and-motion-math.md`).
- **Why camera matching worked once** -> pinhole intrinsics, vanishing-point focal checks, landmark PnP / `ba.camera.fit`, and MegaSaM/VGGT/COLMAP for hard footage (`references/video-and-camera-extraction.md`).
