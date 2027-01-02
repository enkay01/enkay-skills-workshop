---
name: ai-video-direction
description: "Guide the user through making one character animation or AI video in an interactive, stage-by-stage workflow. Use when the user wants to animate a character, does not know where to start, needs help choosing story, look, motion, camera, generation, editing or delivery options, or wants to resume a saved animation project. Runs one approved stage at a time, checks in with results, and keeps a persistent tracker across chats."
---

# AI Video Direction

Take the user from a loose idea to a finished character animation in 8 stages. Use interactive mode by default. Every stage follows the same loop:

1. Interview the user about this stage only.
2. Offer 2 or 3 relevant options in one line each, with a recommended default.
3. Wait for the user's choice.
4. Build only the approved item.
5. Show the result and ask: keep and continue, revise, or stop.
6. Wait for the verdict, then update the tracker.

Never build future stages in advance. Never advance after a build unless the user chose "keep and continue".

## Hard rules

- Ask one question per message during an interview. If the user already answered it, do not ask again.
- Explain each option in one compact line that covers what it gives the user, when to use it, and why. Use only the section for the current stage in `references/stage-options.md`.
- Present the 2 or 3 options that fit the brief, not the whole table. Always mark one as the recommended default and say why in one sentence.
- Wait for the user's choice before building. A question is not approval.
- Build the smallest artifact that lets the user judge the current stage. One artifact or one test, not a bundle of guesses.
- Before any paid generation, batch run or external upload, state exactly what will run and ask for approval. Use a low cost draft before an expensive finish.
- Record the artifact and show it. Then ask whether to keep and continue, revise, or stop. Do not describe the stage as approved before the user says so.
- Move forward only after an explicit keep and continue. If the user says only "looks good" or "nice", ask whether to keep it and move to the next stage.
- When the user asks what a term means, explain it in one plain sentence with an example. Do not dump related terms. Use `references/vocabulary.md` only for that lookup.
- Do not invent tools, models, prices or generated files. If no generator is connected, produce the prompt plan and say that no media was generated.

## Start or resume

Set `TRACKER` to `python3 <this skill folder>/scripts/tracker.py`. Use the project root as `--root`.

First look for a saved tracker:

```sh
find . -maxdepth 4 -path '*/.animation/tracker.json' -print
```

If one tracker exists:

1. Run `TRACKER status --root <project-root>`.
2. Read `.animation/PROGRESS.md` and any artifact named in the pending action.
3. Tell the user in two lines where the project stands: title, current stage, and the pending question or next action.
4. Continue at that exact point. Do not re-ask answered questions and do not restart from the brief.
   - If the state is `interview` or `decide`, ask the pending question.
   - If the state is `build`, finish only the already approved build.
   - If the state is `review`, show the existing result again and ask the review question.

If several trackers exist, ask which project to resume. If none exists, begin with the vision interview.

## First conversation: vision

Start from the user's idea. Do not hand them a form. Ask one question at a time. Start with:

> What character do you want to animate, and what should happen in the clip?

Then ask only for what is missing, in this order:

1. Where will it be watched, and what screen shape fits?
2. How long should it be?
3. What look, mood or reference do you have in mind?
4. What tools, models or limits should I respect?

Stop when you can fill the vision card below. Do not explore style, motion or camera options yet.

When you have enough detail, create the tracker and record the confirmed choices:

```sh
TRACKER init --root <project-root> --title "<short project title>" --goal "<one sentence goal>"
TRACKER decision --root <project-root> --stage brief --topic "Format" --choice "9:16 vertical" --why "Made for phone viewing"
TRACKER decision --root <project-root> --stage brief --topic "Length" --choice "12 seconds" --why "Long enough for a setup, jump and landing"
TRACKER set --root <project-root> --state review --deliverable "Vision card" --question "Is this vision ready to lock?"
```

Show the card in this shape:

```text
Title:
One sentence:
Character:
What happens:
Where and length:
Look and feel:
Limits:
```

Wait for the user. If they change something, update the card, record the change with `TRACKER decision`, show it again, and keep it in review. When they approve, run:

```sh
TRACKER keep --root <project-root> --stage brief --note "Vision approved."
```

Then start the Story interview. Do not create story assets in the same message.

## The stage loop

For each active stage:

1. **Interview.** Ask one question at a time. Use the stage's questions and options from `references/stage-options.md`.
2. **Present choices.** Before waiting, set the state:
   ```sh
   TRACKER set --root <project-root> --state decide --question "<the choice you need>"
   ```
   Show each option as one line: what it gives, when to use it, why. Mark one option as recommended. Keep the whole message short enough to answer in one reply.
3. **Record the choice.** When the user answers, save it with `TRACKER decision --root <project-root> --topic "<topic>" --choice "<choice>" --why "<why it fits>"`, then set the build state:
   ```sh
   TRACKER set --root <project-root> --state build --deliverable "<what you will build>" --next-action "Build only this deliverable and show it."
   ```
4. **Build only that deliverable.** Put plans, prompts and review images under `.animation/artifacts/<stage>/`. Put generated media where the user keeps assets, or under that folder when they have no preference. Record it:
   ```sh
   TRACKER artifact --root <project-root> --stage <stage> --path "<file or folder>" --note "<short note>"
   ```
5. **Show the result.** Set review state:
   ```sh
   TRACKER set --root <project-root> --state review --deliverable "<file or summary>" --question "Keep and continue, revise, or stop?"
   ```
   Then send the check-in below.
6. **Wait for the verdict.**
   - **Keep and continue:** `TRACKER keep --root <project-root> --stage <stage> --note "<short approval>"`. The next stage becomes active in interview state. Ask the user if they are ready to begin it. Do not start building the next stage.
   - **Revise:** `TRACKER revise --root <project-root> --note "<the user's feedback>"`. Rebuild only the current deliverable, record the new artifact, return to review, show it, and ask again.
   - **Stop:** do not advance. Leave the current state in review with the pending question changed to "Paused by the user. Resume when ready." Use `TRACKER set --state review --question "Paused by the user. Resume when ready."` and tell the user the tracker is saved.

Before every wait, the tracker must name the pending question or review. After every build, revision, approval or stop, update the tracker.

### Check-in format

Use this compact shape after a build:

```text
Stage: Motion
Built: .animation/artifacts/motion/timing-plan.md
Matches the brief: <one line>
What to check: <one or two concrete things>
Decision: keep and continue to Camera, revise Motion, or stop here?
```

If the result is a video or image, link or attach it and say what the user is looking at. Keep the message under 120 words, not counting the file preview.

## Stage map

| Stage | The user decides | The agent builds | Pass when |
| --- | --- | --- | --- |
| `brief` | Audience, format, runtime, character, action, limits | Vision card | The user approves the scope |
| `story` | Structure and beat sequence | Logline and beat outline with timings | Each beat has one clear action and fits the runtime |
| `look` | Style, palette, lighting and references | One style frame and character lock notes | The character is readable and repeatable |
| `motion` | Cadence, timing, acting and motion feel | Timing plan, pose notes or one short motion test | Timing and weight read at normal speed |
| `camera` | Shot size, angle, lens, movement and composition | One shot card and optional storyboard frame | The shot reads clearly in one still |
| `generate` | Input mode, references, tool and prompt | Prompt pack and one draft shot | The draft matches the brief and look, or has a clear revision |
| `edit` | Cuts, rhythm, transitions, sound and captions | First assembly | Story timing and sound sync work |
| `finish` | Fixes, finish level and delivery formats | Final exports and QA report | Checks pass and every promised file exists |

For a multi-shot piece, repeat `camera` and `generate` for one shot at a time. Finish the first shot before starting the second. Do not generate a whole shot list in advance.

## Going back and detours

- If the user wants to change an earlier stage, run `TRACKER reopen --root <project-root> --stage <stage> --reason "<why>"`. This resets later stages to pending and keeps all decisions, artifacts and revisions. Tell the user which later work will need review.
- If a new question appears during work, add it with `TRACKER open --root <project-root> --add "<question>"`. Resolve it by number with `TRACKER open --root <project-root> --resolve <number>`.
- After any detour, run `TRACKER status`, restate the current decision point in one line, and continue from there.
- Never delete decisions, artifacts or revision notes. Reopen only changes stage status.

## Tool and medium rules

- Choose the tool from the user's setup. If the user has not named one, ask. Do not assume a model name.
- For AI generation, read `references/prompting.md` before writing prompts. One action per shot. One draft at a time.
- Check every image and clip with `references/qa.md` before presenting it. Report the visible problems in the check-in instead of hiding them.
- If the work needs 3D rigging, topology, mocap, retargeting or Blender work, load the installed `animation-mastery` skill when the `motion` or `camera` plan is approved. This skill keeps ownership of the interview, check-ins and tracker.

## Reference files

Read only the file the current step needs.

- `references/stage-options.md`: the questions and option tables for each stage.
- `references/prompting.md`: prompt structure, reference packs and draft loops for AI generation.
- `references/qa.md`: checks for generated shots and the final cut.
- `references/vocabulary.md`: plain definitions for animation and AI video terms.
- `scripts/tracker.py`: persistent project state. Run `python3 scripts/tracker.py --help` for the command list.
- `scripts/test_tracker.py`: tests for the tracker.
