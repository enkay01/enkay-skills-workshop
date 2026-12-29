# Enkay skills workshop

My personal repository of skills I use for my side projects. Focused on making reading agent output less painful and speeding up some of my workflows.

## Contents

- `design-system/`: The Enkay design system and component store for local HTML documents. It holds `tokens.css`, `components.css`, `copy.js`, `serve.py` for HTTP-served pages, self-hosted Geist fonts, 16 copy-paste component snippets, `STYLE.md`, `BANS.md`, `sample.html` and rendered previews. `PRODUCT.md` at the repo root records its product truth.
- `skills/`: Markdown skill definitions for Antigravity, Claude, Codex, OpenCode and other agent runtimes.
  - `animation-mastery/`: End-to-end animation workflow built on first-principles color-coded proxy decomposition, camera-first matching, transfer/baking math, motion principles, look-dev/physics checklists, and orchestration across Blender/Baku, `llm-serve`, video/image models, Craft CLIs, and Mockup Studio.
    - `references/`: `proxy-first-transfer.md`, `principles-and-motion-math.md`, `video-and-camera-extraction.md`, `tool-orchestration.md`, `lookdev-physics-and-optimization.md`, `video-case-study.md`.
    - `scripts/anim_math.py`: stdlib utilities for squash/stretch volume preservation, `SmoothDamp` and underdamped springs, Rotation Minimizing (Bishop) frames, quaternion continuity checks, and timing/spacing charts.
  - `3d-asset-pipeline/`: End-to-end, art-direction-agnostic 3D game asset pipeline for characters, props, gauntlets and modular levels. Covers multi-part generation through `llm-serve`, headless Blender cleanup, retopo, UVs and baking via Baku (`ba` CLI), shared-rig animation, cloth and hair physics routing, walkthrough-to-modular level assembly, and structured review-gate outputs.
  - `game-mechanics/`: Queryable library of 20 game design mechanics for ideation and rapid prototyping. `references/index.md` lists each mechanic by player feeling, tag, genre fit and setup cost; `references/cards/` holds one card per mechanic with build steps, starting numbers, fit checks, adaptation questions, pitfalls and a quoted source listing. Modes: explore (options for a design goal), pull (one card as a build reference) and spark (one less obvious pick).
  - `align/`: Align with the user on expectations for a spec, plan or design. Restates what the user wants, where the spec or design delivers it, what was assumed, and what was asked for but is not there. Uses the theory-of-mind skill if available.
  - `design-system/`: The skill wrapper that points agents at the installed Enkay system and the lint check.
  - `ui-workflow/`: Coordinated UI and site-suite workflow. Organizes reference capture (`openui.lol`), taste extraction (`/extract-taste`), design-system memory (`/impeccable`), flagship blind iteration (`/gauntlet-loop`), mode-routed cleanup (`/unslop-ui` vs `/impeccable critique` + `audit`), motion (`emilkowalski/skills`), strict TypeScript (`/anti-slop-ts`), and periodic convergence (`/converge`), plus `scripts/ensure_deps.py` and `scripts/design_lint.py`.
  - `be-bold/`: Thorough analysis with recommendations that reach a large part of the goal, use a novel approach, or carry their own iterations to completion.
  - `move-37/`: First-principles thinking that finds the legal, non-obvious move which changes the shape of a problem, pushed to 1000x ambition. Manual invocation only.
  - `council/`: A council of language-model subagents that confer about a request on a shared swarm board and settle on a recommendation.
    - `templates/swarm-board.md`: the board the user reads.
    - `templates/member-brief.md`: the brief given to each council member.
    - `scripts/swarm.py`: creates the swarm directory outside the project, rebuilds the board from the entries, applies the consensus rule, and removes swarms that are done or abandoned.
    - `plugin/index.ts`: an opencode plugin that sweeps abandoned swarms after a session finishes a turn.
  - `mockup-studio/`: Put visual work in Mockup Studio. Emit a run bundle for any image, 3D model, UI mockup, type specimen or icon set, open the studio, and give the user the link to review, compare and annotate candidates.
  - `mockup-revise/`: Act on a Mockup Studio revision brief or review packet and emit the next generation bundle that answers every annotation.
  - `mockup-prune/`: Delete old generations and the annotations, crops and exported packets that point at them.
  - `unslop-ui/`: Thirty rules for fixing interfaces that look AI-generated, from gokhan's (@gkurttech) "How to unslop your UI" (parts 1, 2, and 3), plus a final checks list. Covers colored left borders, extra text, nested modals, plain copy, deletion, exception badges, layout shift, clickable rows, real app conventions, matching skeletons, glows and gradients, emoji icons, fake live dots, eyebrow labels, scrollbars, specific button actions, fewer font sizes, unusual characters, invented numbers, reused components, drawn photos, sparkles icons, one date and number format, color for meaning, hover highlights, one primary button, AI filler words, fewer borders, one page width, and exact alignment.
  - `swift-design-patterns/`: Swift and iOS architecture and design-pattern decision guide for modern SwiftUI apps. Rule of Three heuristic, a decision matrix (Model-View with Observation, dependency injection, adapter, facade, repository, state machine, router, screen models, concurrency, SwiftData with CloudKit sync, App Intents, extensions, notifications, Swift Testing), plus `references/`: `decisions.md`, `patterns.md`, `state-navigation.md`, `concurrency.md`, `data.md`, `system-integration.md`, `testing.md`, `anti-patterns.md`.
  - `come-again/`, `converge/`, `google-developer-docs-style/`, `speak-normal/`: writing and review helpers.
- `tools/mockup-studio/`: the local visual review studio behind the `mockup` CLI.
- `taste/`: Measured taste sources from the Figma and FigCraft design editors, with the chosen FigCraft values and two canvas pages.

Run `make install` to symlink the skills into your agent runtimes, link `design-system/` to `~/.agents/design-system`, write the HTML design system rules into the global instruction files for OpenCode, Codex and Antigravity, and put `mockup` on PATH. The `mockup` CLI needs `npm --prefix tools/mockup-studio run build` once.
