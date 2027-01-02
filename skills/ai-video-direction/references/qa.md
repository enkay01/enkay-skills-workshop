# Quality checks

Check every generated draft and the final cut. Report visible problems in the check-in instead of hiding them.

## How to review a clip

1. Watch once at normal speed with sound. Does the action read, and does the character stay the same person?
2. Step through at the cut points and at the fastest part of the action. Look for body, foot and prop errors.
3. Compare the first, middle and last frames with the approved character lock and style frame.
4. Check the cut against the beat plan: does each beat land in its time slot?
5. Write the problems as a short list with timestamps and the frame region. Fix the biggest problem first.

If a shot has three or more major defects, shorten or cut the shot before it breaks. A clean 2 second shot is better than a broken 6 second shot.

## Generated image and video checks

| Check | How to spot it | First fix |
| --- | --- | --- |
| Character drift | Face, age, build, outfit or colours change between frames or shots | Use the same character lock and seed, add a start frame, simplify the action or cut before the drift |
| Style drift | Line, shading or texture changes | Reuse the style frame, lock the seed, remove conflicting style words |
| Flicker and texture crawl | Outlines or surfaces shimmer while the subject is still | Deflicker in the edit, reduce texture words or short references, or regenerate |
| Extra fingers or merged limbs | Hands or arms have the wrong count or melt together | Reframe or hide the hand, use a simpler pose, or regenerate that section |
| Limb morphing | A limb changes shape or passes through the body | Shorten the shot, cut before the error, use a pose or depth reference |
| Foot sliding | A planted foot moves across the floor | Lock the camera, add a clear contact phrase, use a reference or cut around the feet |
| Floaty motion | The body has no weight or the landing has no impact | Add anticipation, contact and settle beats; add squash on the landing and weight in the recovery |
| Everything moves at once | Background, camera and every body part move together | Keep the camera static, name one main action, keep secondary motion small |
| Camera drift | The frame creeps when the shot should be still | Use a locked-off shot, reduce motion strength, or stabilise in the edit |
| Dead eyes or plastic face | Face looks frozen, glossy or empty | Add a blink, eye dart or small brow move; reduce smoothing and upscaling |
| Accidental slow motion | Action feels stretched or weightless | Check playback rate and frame interpolation; shorten the shot or re-time in the edit |
| Garbled text | Signs or captions contain nonsense letters | Remove text from the scene and add real text in the edit |
| Object permanence | A prop disappears, changes size or swaps sides | Simplify the prop, keep it out of the action, or cut around the change |
| Physics error | A heavy object floats, a jump ignores gravity or cloth moves the wrong way | Use a reference, add weight cues and keep the action short |
| Lip sync | Mouth does not match the voice | Use a close-up sparingly, match visemes or hide the mouth, or switch to voice-over |
| Unmotivated motion | A character or camera moves without a reason | Remove secondary moves and reconnect the action to the story beat |

## Final cut checks

Check the whole edit, not only single shots.

- Story: the opening hook reads in the first seconds, and the ending lands.
- Continuity: screen direction, eyeline, costume, props and light stay consistent across cuts.
- Pacing: cut on action or beat where possible. Remove any hold that does not earn its time.
- Sound: dialogue and effects sync with the picture, levels are even, and no clip or click appears at a cut.
- Captions: readable at normal speed, inside safe zones, and spelled correctly.
- Loop: if the piece loops, the last frame meets the first without a jump.
- Delivery: resolution, aspect ratio, frame rate, duration, codec and audio are correct for the promised specs.
- Files: every promised export exists and opens. Provide the paths.

## Final handoff

Show the final file and give a short list:

- What was delivered.
- Duration, resolution and frame rate.
- Any known issue that remains.
- Where the project files and tracker live.

Then ask if the user wants any revision. The tracker stays saved either way.
