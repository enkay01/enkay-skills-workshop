# Enkay skills workshop

My personal repository of skills I use for my side projects. Focused on making reading agent output less painful and speeding up some of my workflows.

## Contents

- `skills/`: Markdown skill definitions for Antigravity, Claude, and agent runtimes.
  - `be-bold/`: Thorough analysis with recommendations that reach a large part of the goal, use a novel approach, or carry their own iterations to completion.
  - `council/`: A council of language-model subagents that confer about a request on a shared swarm board and settle on a recommendation.
  - `mockup-studio/`: Instructions for emitting run bundles for Mockup Studio and acting on its review packets.
    - `templates/swarm-board.md`: the board the user reads.
    - `templates/member-brief.md`: the brief given to each council member.
    - `scripts/swarm.py`: creates the swarm directory outside the project, rebuilds the board from the entries, applies the consensus rule, and removes swarms that are done or abandoned.
    - `plugin/index.ts`: an opencode plugin that sweeps abandoned swarms after a session finishes a turn.
