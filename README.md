# Enkay skills workshop

My personal repository of skills I use for my side projects. Focused on making reading agent output less painful and speeding up some of my workflows.

## Contents

- `skills/`: Markdown skill definitions for Antigravity, Claude, and agent runtimes.
  - `be-bold/`: Thorough analysis with recommendations that reach a large part of the goal, use a novel approach, or carry their own iterations to completion.
  - `council/`: A council of language-model subagents that confer about a request on a shared swarm board and settle on a recommendation.
    - `templates/swarm-board.md`: the board the user reads.
    - `templates/member-brief.md`: the brief given to each council member.
    - `scripts/swarm.py`: creates the swarm directory outside the project, rebuilds the board from the entries, applies the consensus rule, and removes swarms that are done or abandoned.
    - `plugin/index.ts`: an opencode plugin that sweeps abandoned swarms after a session finishes a turn.
  - `mockup-studio/`: Put visual work in Mockup Studio. Emit a run bundle for any image, 3D model, UI mockup, type specimen or icon set, open the studio, and give the user the link to review, compare and annotate candidates.
  - `mockup-revise/`: Act on a Mockup Studio revision brief or review packet and emit the next generation bundle that answers every annotation.
  - `mockup-prune/`: Delete old generations and the annotations, crops and exported packets that point at them.
  - `come-again/`, `converge/`, `google-developer-docs-style/`, `speak-normal/`: writing and review helpers.
- `tools/mockup-studio/`: the local visual review studio behind the `mockup` CLI.

Run `make install` to symlink the skills into your agent runtimes and put `mockup` on PATH (it needs `npm --prefix tools/mockup-studio run build` once).