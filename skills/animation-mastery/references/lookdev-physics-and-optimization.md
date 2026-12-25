# Look-dev, reactive physics, gameplay animation, and optimization

## 1. Blockout-to-realism polish checklist

After animation and camera lock, replace graybox props with final beveled, textured assets and inspect zoomed-in `Reference | Final` split screens. Watch first for sharp 90-degree edges (bevel them — pure mathematical edges betray CG immediately), missing wear/rust/storytelling grime, and wrong roughness/reflection response on walls and floors (dull light often means wrong roughness, not weak light intensity).

### UE5 Realism Checklist (captured verbatim from source video) and cross-engine mapping

Use this checklist as a single audit pass while holding your target FPS:

| Category | UE5 settings (verbatim from source video) | Blender / Baku equivalent | Unity URP equivalent |
| --- | --- | --- | --- |
| **Rendering** | Screen Percentage, Anti-Aliasing Method (TSR or TAA), View Distance | Render resolution percentage, EEVEE TAA samples / Cycles adaptive sampling, Camera `clip_end` | Render Scale, TAA / SMAA, Camera Far Clip / LOD Bias |
| **Materials** | Material Quality Level, Texture Resolution, Roughness, Normal Maps | Principled BSDF Roughness/Normal maps, `ba.bake.maps` (tangent normal, AO, height, roughness) | URP Lit Shader, texture mipmap limits & compression, Roughness/Smoothness + Normal maps |
| **Lumen GI** | Lumen Scene Lighting Quality, Lumen Scene Detail, Final Gather Quality | Cycles diffuse/glossy bounces, EEVEE raytracing / irradiance volume | Baked Lightmaps / APV (Adaptive Probe Volumes) / Screen Space GI |
| **Reflections** | Lumen or SSR Quality, Max Roughness, Samples Per Pixel (if supported) | EEVEE Screen Space / Raytraced Reflections, Cycles glossy bounces + HDRI world | Reflection Probes, Screen Space Reflections (custom/deferred), roughness cutoff |
| **Lighting** | Light Intensity, Color Temperature, Source Radius, Indirect Lighting Intensity | Light energy (W / W/m²), Blackbody temperature, `shadow_soft_size` / radius, bounce weight | Intensity, Kelvin color temp, Area/Soft shadow radius, Indirect Multiplier |
| **Shadows** | Shadow Quality, Virtual Shadow Maps, Contact Shadows | EEVEE shadow resolution & pool (check `degraded_warnings`!), Cycles ray shadows | URP Shadow Resolution, Cascades, Soft Shadows, Screen-Space Contact Shadows |
| **Ambient Occlusion** | Screen Space AO (SSAO), Intensity, Radius, Quality | EEVEE Fast GI / AO, baked AO map (`ba.bake.maps`), Cycles natural occlusion | URP SSAO Renderer Feature (Intensity, Radius, Sample Count) |
| **Volumetric Fog** | Fog Density, View Distance, Volumetric Scattering Intensity | World `Principled Volume` / `Volume Scatter` with anisotropy & distance clamp | Volumetric Fog / Exponential Height Fog + local fog volumes |
| **Color and Exposure** | Metering Mode, Exposure Compensation, White Balance, Contrast | `view_transform` (`AgX` or `Standard`), `exposure`, `look` contrast, Color Balance | Post-Processing Volume: ACES Tonemapping, Exposure, White Balance, Contrast |
| **Lens Effects** | Bloom (Glow), Chromatic Aberration, Depth of Field, Motion Blur | Compositor Glare (Bloom), Lens Distortion (subtle!), Camera DOF f-stop, Motion Blur shutter | URP Bloom, Chromatic Aberration (subtle), Depth of Field, Motion Blur |

Guardrail: keep **Chromatic Aberration**, **Motion Blur**, and **Bloom** subtle unless horror/stylized intent demands them. Check that EEVEE has no shadow-pool overflow (`strict_warnings: true` in Baku).

## 2. Contact-frame-coupled reactive physics

In the source video, giant dentures jumping on a wet corridor floor felt flat until every landing frame triggered custom water splashes aligned to the exact jaw footprint. Always drive secondary physics from **exact measured animation contact frames**, never guessed delays.

### Workflow

1. Extract exact contact frames from the verified animation using `ba.spatial.clearance` (for example `gap_mm <= 0.5` transition frames between `DISJOINT` and `CONTACT`/`INTERSECTING`) or vertical velocity sign flips from negative to zero.
2. Export contact timestamps, world footprint position, impact velocity, and object bounding shape as a compact JSON event list.
3. Run the matching native solver in Baku:
   - **Splashes / puddles / wet trails:** `ba.fluid.solve` with `layers: ["shallow_water"]` (512²–1024² plate driven by keyed drop/collider footprints) or 3D FLIP scenarios (`water`, `blood`, `slime`, `honey`, `oil`, `milk`, `mercury`). Mark walls/floors/props `sticky: true` to keep wet trails.
   - **Garments / curtains / loose straps:** `ba.cloth.solve({objects, frames, preset})` (GPU-accelerated keyed playback). Check clipping afterward with `ba.spatial.clearance` against limbs.
   - **Fleshy jiggle / gums / cushions:** `ba.softbody.solve({objects, frames, preset})` (`flesh`, `muscle`, `cushion_foam`, `silicone_rubber`, `jelly`, `firm_rubber`).
   - **Debris / popping teeth / kicked props:** `ba.rigid.solve` (with inherited linear/angular velocity at detachment frame `F_detach`!).
4. Attach synced audio events (`moss-soundeffect-2` or WAV stems in `ba edit`) at exact sample offsets (`48 samples/ms`) matching each contact frame.
5. Do not smooth or reposition a cached liquid mesh after solving; re-light the cache instead.

### Secondary-motion portability gate

Blender Cloth and `ba.cloth.solve` produce cached frames. They do not export as spring bones in FBX or glTF. Before dressing a character that must ship as GLB or VRM, choose a portable helper:

- Hair and light accessories: VRM SpringBone, HairDeck chains, KawaiiPhysics or the Blender VRM add-on, with head and shoulder colliders.
- Skirts, robes and capes: openClothSim or AnimeVRM.engine cloth at runtime, with bone hulls and hand probes.
- Offline film only: Blender Cloth, Chaos Cloth, `ba.cloth.solve` or ppf-contact-solver. Bake from measured contact frames and keep the cache out of the runtime contract.

Check clipping while walking, sitting, turning and raising a leg. A spring chain that passes through a knee at rest is not finished.

## 3. Gameplay-coupled animation rules

Cinematics reward exact framing; gameplay rewards readability, responsiveness, and surprise:

- **Attack telegraph / anticipation window:** Give enemies/bosses a `1.0–2.0 s` readable pause, wind-up pose, or audio cue before lethal lunges so the player has time to read and dodge/run.
- **Unpredictable cadence:** Randomize speed multipliers, attack selection, and recovery pauses within tight bounds so a boss cannot be memorized mechanically while keeping every move physically grounded.
- **Interruptible recovery / cancel windows:** Tag every animation clip with explicit frame markers (`windup_start`, `active_hit_start`, `active_hit_end`, `cancel_window`, `contact_foot_L`, `contact_foot_R`, `sfx_trigger`).
- **Root motion vs in-place:** Use **in-place** loops for crowds, VAT baking, and responsive player strafing; use **root motion** (or extracted horizontal displacement curve) for heavy lunges, crawls, and cinematic transitions where foot lock matters most.

## 4. Optimization and shipping gate

Never leave raw unoptimized 4K textures or dense AI-generated meshes in a real-time scene:

1. **Geometry & LODs:** Generate `LOD0`, `LOD1`, and simple `Collision` hulls for every hero/prop. Size budgets to target platform (mobile vs PC). Keep high-poly AI output hidden as a bake source only.
2. **Texture compression & resolution:** Downscale background props and secondary materials; reserve high texel density for close-up focal parts (faces, hero props, viewmodel weapon/hands). Bake tangent normal/AO/roughness maps cleanly onto UV-unwrapped LODs.
3. **Crowd path (VAT):** For high crowd counts (for example Speed Walk's instanced crowd), bake Vertex Animation Textures (`SWVAT02`) against the **final exported mesh** (GLB export can split UV seam vertices, changing `vertexCount`).
4. **Profile in real playback:** Play through the actual game/scene multiple times, log frame-time spikes, locate the root bottleneck (CPU skinning/physics vs GPU draw calls/overdraw/shadows/volumetrics), fix one bottleneck at a time, and re-measure at target FPS (for example 60 fps).
