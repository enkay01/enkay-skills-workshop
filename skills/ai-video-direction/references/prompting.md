# Prompt and reference guide

Use this during the `generate` stage, after the user chooses the input mode, references and draft strategy. Write one prompt pack for one shot.

## Prompt pack

Save the pack as `.animation/artifacts/generate/shot-01-prompt.md` or beside the shot. It has five blocks.

### 1. Character lock

Repeat this block word for word in every shot. Do not paraphrase it between shots.

```text
CHARACTER: Milo is a small orange tabby cat with a slim build, white muzzle and paws, green eyes, a red scarf and one torn left ear.
```

Include only fixed features the user approved: species, age, build, hair, eyes, skin or fur, outfit, colours and one identifying mark or prop.

### 2. Style lock

Describe the render, not the action.

```text
STYLE: 2D cel animation, clean dark-brown outline, flat warm palette of orange, cream and teal, soft key light from the left, subtle paper texture, no 3D shading.
```

Keep it to one medium, one line treatment, one palette and one lighting idea. Remove words that fight the style reference.

### 3. Shot prompt

Use this order for one shot:

```text
[shot size] of [character] [doing one action] in [place]. [one camera move or locked-off]. [light]. [style]. [duration] at [frame rate], [motion cadence].
```

Example:

```text
Medium full shot of Milo the orange tabby cat crouching and jumping onto a wooden crate in a sunlit kitchen. Static 50mm eye-level camera. Soft morning key light from the left with a warm rim light. 2D cel animation with clean outline and flat orange, cream and teal palette. 4 seconds at 24 fps, animated on twos. Quick crouch, snappy jump, soft landing with ears and scarf settling after the body.
```

One action per shot. If the story needs a second action, use a second shot or use first and last frames with the user's approval.

### 4. Motion and timing phrase

Say how the action moves, not only what it is. Use plain motion words:

- Anticipation: "short crouch before the jump".
- Snap: "fast action over 4 frames".
- Hold: "holds the pose for half a second".
- Follow-through: "ears and scarf lag behind and settle after the body stops".
- Weight: "heavy landing with a low squash and slow recovery".
- Hand-drawn cadence: "animated on twos" or "limited motion with held poses".
- Subtle idle: "small breathing, one blink, eyes dart to the left before the head turns".

Keep one main motion idea per shot. Add one secondary motion at most.

### 5. Avoid list

Keep the list short and specific to known problems. It supplements the character and style locks. Do not use it to describe the whole scene.

```text
AVOID: changing face or outfit, extra ears or limbs, merged fingers, floating feet, sliding feet on the floor, warped props, flickering outlines, camera drift, text, watermark, extra characters.
```

## Reference handoff

Use references in this order of importance:

1. Character reference controls identity.
2. Style reference controls rendering.
3. First frame controls the starting pose, light and framing.
4. Last frame controls the ending pose.
5. Motion or camera reference controls timing and movement.

When two references disagree on identity, keep the character reference. When they disagree on lighting, follow the lower resolution style reference or light the scene to match the approved style frame. State which reference has priority in the prompt pack.

For image-to-video, use the approved style frame as the first frame. Do not add a second style reference unless the first frame loses the look.

## Settings and draft loop

- Start with a low cost draft. Keep the resolution and duration at the minimum that shows the action clearly.
- Lock the seed when the tool supports it and you find a composition worth keeping.
- Change one thing between attempts: one prompt phrase, one reference, the seed, or one control strength. Record the change.
- Log the tool, model, mode, resolution, duration, frame rate, seed, references and output path under the artifact note.
- If the tool has first and last frame control, use it for loops, landings and poses that must match the next shot.
- If the tool has pose, depth or motion control, use it only when the prompt and start frame are not enough. Do not add every control at once.
- Upscale, interpolate and polish after the draft and timing are approved. Finish work will not save a shot with a wrong action or a drifting face.

## When no generator is connected

Write the prompt pack, reference list and planned settings. Save the pack as the artifact. Tell the user no media was generated and ask whether they want to run it in their tool or connect one. Do not claim a clip exists.

## Review after generation

Run the checks in `references/qa.md`. Show one draft, list any visible problems in the check-in, and ask for keep, revise or stop. Do not generate a second paid variant until the user asks for a revision.
