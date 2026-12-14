---
name: council
description: "Run a council of language-model subagents that confer about the user's request on a shared swarm board and settle on a recommendation. Use when the user says 'council', asks for a swarm, wants several models to debate or review a question before acting, or asks for a second opinion from a panel. Members score agreement, the orchestrator reads the scores to decide when consensus is reached, and the board keeps the opinions, the recommendation, and the reason."
---

# Council

A council is a group of language-model subagents that answer the same question and then read each other's answers. Each member writes an opinion onto a swarm board with an agreement score. An orchestrator reads the board, watches for deadlocks, and decides when the council has settled. The board is the deliverable: it holds every opinion, the recommendation, and the reason for it.

Use this when the user wants breadth before a decision, not when they want one answer fast.

## The roster

These are the only members allowed on a council. Pick the ids at run time from the model list, because ids and availability change. If a member cannot be reached, say so plainly and run the council with whoever answered. Do not quietly swap in a model from outside this list.

| Member | Model id | Use for |
| --- | --- | --- |
| GLM-5.3 | `opencode-go/glm-5.3` | general reasoning |
| GLM-5.3 Flash | `opencode-go/glm-5.3-flash` | multi-modal work, anything with images |
| DeepSeek V4.1 | `opencode-go/deepseek-v4.1-flash` | general reasoning, code |
| MiniMax M4 | `opencode-go/minimax-m4` | general reasoning |
| MiMo V2.6 Pro | `opencode-go/mimo-v2.6-pro` | general reasoning |
| SubQ Savant 1.4 | `opencode-go/subq-savant-1.4-free` | general reasoning |
| Qwen4 Fast | `colab-qwen/colab-qwen-fast` | general reasoning, cheapest local engine |
| Qwen4 Ultrafast | `colab-qwen/colab-qwen-ultrafast` | general reasoning, fastest local engine |

SubQ Savant 1.4 is free-tier and in beta, so it can hit a usage limit. If it does, report that and run the council without it.

Qwen4 Fast and Qwen4 Ultrafast run on your own Colab session, not on a hosted provider, so start one before the council: `qwen-colab up fast` or `qwen-colab up ultrafast`. If no session is running, say so and run the council without it. `fast` on a T4 burns about 1 to 2 compute units an hour and is the cheapest local member; `ultrafast` on an L4 burns 2.73.

The default council is GLM-5.3, MiniMax M4, and DeepSeek V4.1. Add or drop members when the user names them, when the work is multi-modal (use GLM-5.3 Flash in place of GLM-5.3), or when the question is narrow enough that three would waste tokens.

## The swarm board

The board is one compact file plus a folder of raw entries. Both live outside the project, so a council never dirties a repository:

```
~/.local/share/opencode/swarm/<project>-<hash>/<slug>/
  board.md
  proposal.md
  conclusion.md
  roster.md
  entries/
    r1-glm-5.3.md
    r1-minimax-m4.md
    r1-deepseek-v4.1.md
```

`<project>-<hash>` comes from the project's git root, or the current directory when there is no git root. Set `COUNCIL_SWARM_HOME` to keep swarms somewhere else.

`slug` is a short kebab-case label for the question, for example `auth-rewrite`.

`init` prints the full path. Use that path everywhere, including in the member briefs, because it is absolute and outside the project. Members run in the same session and can write there. If the user has an `external_directory` permission rule set to `ask`, add an `allow` rule for the swarm home, otherwise every member write prompts.

`board.md` is the file the user reads. It carries the request, the proposal, one entry per member with their score, and the conclusion with the reason. Start it from the template at `templates/swarm-board.md` relative to this skill's directory.

Each member writes its own entry file under `entries/`, named `r<round>-<member>.md`. One file per member avoids two members writing the same board at once and losing each other's text. The orchestrator assembles `board.md` from those entries after each round, so the board always reflects the whole council. The board keeps the latest round in full and gives earlier rounds as one line of scores, so it stays readable however many rounds run. Every round's full entries stay on disk under `entries/`.

The orchestrator writes `proposal.md` and `conclusion.md` by hand. The script reads them when it rebuilds the board.

## The helper script

`scripts/swarm.py` relative to this skill's directory does the mechanical parts: it creates the swarm directory, rebuilds the board from the entries, and applies the consensus rule so the orchestrator does not count scores by hand.

```
python3 scripts/swarm.py init <slug> --request "<the request>" --member <name> --member <name>
python3 scripts/swarm.py render <slug>
python3 scripts/swarm.py status <slug>
python3 scripts/swarm.py clean <slug>
python3 scripts/swarm.py sweep --older-than 7d
```

`init` creates the swarm directory with the board, the request, the roster, and an empty entries folder, then prints its path. Pass `--member` once per council member. The roster fixes the size of the council, so the two thirds threshold does not shift as members answer.

`render` rebuilds `board.md` from every entry and prints it. `status` prints the state for the latest round: `converged`, `blocked`, `undecided`, or `incomplete` when a member has not answered yet. It also prints a deadlock line when the last two rounds scored identically and a member is still blocking.

`clean` prints the conclusion, then deletes the swarm. `sweep` deletes every swarm nobody has touched for a while, which catches runs that were abandoned. Both take `--dry-run`.

Run the script from inside the project. It works out which project it is in from the git root, so a subdirectory works too.

## Roles

The orchestrator runs the council. It sets up the board, spawns members, reads the board after every round, decides whether to hold another round, and writes the conclusion. The orchestrator does not give its own opinion on the question. It reports what the council concluded.

Members answer the question. They read the board, write their opinion and score, and stay inside the roster. A member does not edit the board file itself and does not talk to the orchestrator about anything except its entry.

Two ways to run this, depending on how long it takes:

- The invoking agent orchestrates directly. This is the default and it handles almost everything. The invoking agent has the `subagent` tool, which takes a `model` argument, so it can put a different model on each member.
- A dedicated orchestrator subagent orchestrates for long runs, so the invoking agent stays free for other work. A subagent cannot spawn subagents on its own, so the dedicated orchestrator must use the `workflow` tool, whose `agent()` call takes `model`. Spawn the dedicated orchestrator with a strong general model, give it the roster, the board path, and the procedure below, and tell it to report the final board contents back to the invoking agent.

## Running a round

1. Run `init` with a slug, the request, and one `--member` flag per council member. It prints the swarm path. Write the first proposal to `proposal.md` inside that path. For round one this is the position the council is being asked to agree with.
2. Spawn every member in parallel with the `subagent` tool, one call per member, each with its own `model` id from the roster. Give each one the brief from `templates/member-brief.md` with the placeholders filled in. The brief carries the request, the paths, and the score table.
3. Wait for every member. Do not start a second round while a member is still working.
4. Read each entry file. If a member returned its text but never wrote the file, write the file yourself from the returned text. If a member produced neither, record it as missing and exclude it from the tally.
5. Revise `proposal.md` so it answers the concerns raised this round. The proposal is what the council is being asked to agree with, so it has to reflect the latest round of concerns before the next round scores it. Keep it to a few sentences.
6. Run `render` to rebuild `board.md`, then run `status` to get the state.
7. Either conclude or hold another round, using the rules below.

For rounds after the first, the brief changes. Tell each member to read `board.md` first, to name the specific concerns they are answering, and to say what would move their score up. Give each member the concerns raised against that member's own position, and give the other members the general direction of the disagreement.

## Agreement scores

Every member scores the council's position, from 1 to 5.

| Score | Meaning | Effect |
| --- | --- | --- |
| 5 | Total agreement | Supports proceeding |
| 4 | Mostly agreed, no critical concerns, okay to proceed | Supports proceeding |
| 3 | Some concerns, no critical ones | Supports proceeding but can be outvoted |
| 2 | Major concerns | Blocks. The council cannot conclude until this score reaches 3 |
| 1 | Total disagreement | Blocks, and takes priority over every other concern |

## When the council has settled

Let `n` be the size of the council. Count three groups: blocking members scoring 2 or 1, strong members scoring 4 or 5, and soft members scoring 3.

The council concludes when all three of these hold:

- Every council member answered the round. A round missing a member cannot settle anything.
- No member is blocking.
- At least two thirds of the council scores 4 or 5.

A soft member of 3 is outvoted by that two thirds majority. Record their concerns in the conclusion as caveats rather than dropping them, because a 3 usually means the member wants something recorded, not something changed.

When two thirds of the council scores 4 or 5 but one member is still at 1 or 2, the council does not conclude. The blocking member holds it. Give that member another round aimed at their concerns, and let the others respond to the disagreement. A member who has addressed their concerns may raise their own score.

If nobody blocks but fewer than two thirds score 4 or 5, hold one more round and ask the soft members to say whether their concerns were met. If the scores still do not move, conclude anyway and record the unmet concerns in the conclusion.

## The round cap

Cap a run at three rounds by default. The cap covers every path: a deadlocked council, and a council where nobody blocks but fewer than two thirds score 4 or 5.

The orchestrator may raise the cap when it says why, and the reason goes in `conclusion.md` next to the recommendation, so it survives `clean`. A usable reason names what the next round can test, for example a blocking member named the condition that would move their score. Wanting to keep trying is not a reason.

A round voided by a missing member does not count against the cap. An incomplete round cannot settle anything, so it should not push a council into a split.

## Deadlocks

A deadlock is when the council stops converging: scores unchanged across two rounds while a member remains blocking, or two members holding opposite positions with no movement in their scores. The `status` command flags the first case.

Do not leave it running. Pick one of these:

- Get it moving again. Narrow the question to the point the members actually disagree on and run a round on that. Ask the blocking member to state the one concrete change that would move their score up, then put that change to the council. A member that stays at 2 but names the condition that would move it to 3 or 4 has given the orchestrator the next proposal. Read that condition out of the entry and build the revised proposal around it.
- End the swarm. When a disagreement looks fundamental rather than resolvable, conclude on the position most members hold and record the dissent in full, with each dissenting member's score and reasoning. Ending on a split is not consensus. Say so in the reply and in the conclusion.

If the council is still deadlocked when it reaches the cap, end it and record the split.

## Finishing

Write the conclusion to `conclusion.md` with three fields: `Recommendation:`, `Reason:`, and `Dissent:`. Wrap lines freely, the script joins them. Then run `render` so the board carries the conclusion.

Name the dissent in the same file, and give any member who was outvoted at 3 the credit for their caveats.

Then tell the user what the council decided, which members were on it, what each scored, and where the board lives. Mention any member that could not be reached. Keep it short. The board holds the detail.

## Cleaning up

Swarms sit outside the project, so a council never leaves files in a repository. They still take up space, so remove them when the run is done.

After the reply, run `clean <slug>`. It prints the conclusion first, so the recommendation, the reason, and the dissent stay in the transcript after the files are gone. Skip `clean` when the user asks to keep the board, and tell them where it is.

Do not clean a swarm mid-run. Members read the board between rounds, so it has to survive until the conclusion is written.

Runs that were abandoned leave a swarm behind. `sweep --older-than 7d` removes them, and the plugin at `plugin/index.ts` runs that sweep when a session goes idle. Install it once by adding the plugin directory to `plugins` in `~/.config/opencode/opencode.jsonc`:

```jsonc
{
  "plugins": ["file:///absolute/path/to/skills/council/plugin"]
}
```
