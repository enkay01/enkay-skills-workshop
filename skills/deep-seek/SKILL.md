---
name: deep-seek
description: "Run a swarm of research subagents where each starts from a different seed of rare context, so the search spreads past the obvious top results into archives, papers, niche engines and personal sites. Use when the user invokes /deep-seek, asks for a research swarm, or asks to find what the obvious answer misses on a hard question."
---

# Deep Seek

Deep Seek runs a swarm of research subagents against one hard question. The goal is to beat the mid-tail: the average answer a normal search produces. Each subagent starts from a different seed, meaning a different source family, search tactic, engine, context or constraint. The swarm searches where ranking systems rarely send it, then a strong model triages the findings and separates rare evidence from true evidence.

Use this for literature scans, design decisions, benchmark research, competitive teardowns, or any question where the top ten results are not trusted. Do not use it for quick lookups or tasks with a known answer.

The idea comes from Soham Bafana's note on seeding subagents with entropy, Gwern's Internet Search Tips, and Benjamin Hollon's "A Secret Web". The seed bank in `references/seed-bank.md` turns those sources into usable starting points.

## The rules

- Rare is not true. A source found through an obscure route gets the same scrutiny as one from a top result. Require a direct quote, a URL, a date and a primary source where one exists.
- Different seeds, on purpose. Random seeds waste agents. The orchestrator checks that the deck covers distinct ground before launching anything.
- Evidence over novelty. Triage ranks findings by how well they answer the question and how well they are supported, not by how strange they are.
- Empty is a result. An agent that finds nothing says so. Padding with weak sources is a failure.

## Running a deep seek

### 1. Write the baseline

State the question and the answer a normal search would give. Put the question in `request.md` and the baseline in `baseline.md`. This is what the swarm is trying to beat or disprove. Keep the baseline short: a few sentences or a short list.

### 2. Build the seed deck

Create one seed per agent from the axes in `references/seed-bank.md`. No two agents get the same combination.

- Source family: academic paper, patent, standard, government archive, court record, mailing list, code repository, conference talk, personal blog.
- Search tactic: title fragments, author search, citation chaining, date range, filetype search, archive recovery, site exclusion.
- Engine: Marginalia, Clew, Wiby, Mojeek, Internet Archive, Google Scholar, HathiTrust.
- Context: a named document, an era, a non-English source, an adjacent field.
- Stance: the strongest case against the consensus, documented failures, pre-2010 practice.
- Constraint: find a primary source, find a number, find a source none of the top ten results cite.

Write the deck to `seeds.md` as one row per agent: agent name, seed, and the one thing that makes it different. Use the agent names `a1` to `aN`.

The default swarm size is 8 agents. The user can set another number. Above 12, check that the seed deck still has genuinely distinct seeds.

### 3. Launch the agents

Run `init` with the slug, the request, and one `--agent` flag per agent. It prints the swarm path. Use that absolute path in every brief.

Give each agent the brief from `templates/agent-brief.md` with its seed filled in and the absolute path to `references/seed-bank.md`. Launch all agents in parallel. Each agent writes only its own entry file at `<swarm path>/entries/<agent>.md` and returns the same text as its final message.

The brief forbids SEO listicles, AI summaries and content farms. It requires every finding to carry a claim, a direct quote, a URL, a date, how it was found and a confidence note. It tells the agent to record dead ends and leads, and to mark the search empty if nothing holds up.

### 4. Triage

Read every entry. Write `triage.md` with:

- duplicate findings grouped into one claim;
- each claim's sources, with single-source claims flagged;
- claims that contradict each other;
- gaps the seeds did not cover;
- the three to five findings that most change the answer.

Do not discard a claim because only one agent found it. Flag it and try to confirm it in synthesis.

### 5. Synthesize and test

A strong model reads the full pool and the baseline. It separates agreements from conflicts, names what is still unknown, and states whether the evidence beats the baseline. Where the task allows, send the leading claims to experiments, prototypes or a direct check against the primary source.

Write `conclusion.md` with `Answer:`, `Evidence:` and `Dissent:` fields. `Evidence:` names the strongest sources and the single-source claims. `Dissent:` records credible findings that point the other way. Run `render` so the board carries the conclusion.

Then tell the user the answer, how it differs from the baseline, which findings are weakest, and where the board lives. Keep the reply short. The board holds the detail.

## Roles

The invoking agent orchestrates directly by default. It builds the deck, spawns the agents with the `subagent` tool, reads the entries, and writes the triage and conclusion.

For a long run, spawn a dedicated orchestrator subagent with a strong general model so the invoking agent stays free. A subagent cannot spawn subagents on its own, so the dedicated orchestrator must use the `workflow` tool, whose `agent()` call can launch the research agents. Give it the slug, the request, the roster and the procedure above, and tell it to report the final board back.

## The swarm board

The board lives outside the project, so a run never dirties a repository:

```
~/.local/share/opencode/deep-seek/<project>-<hash>/<slug>/
  board.md
  request.md
  baseline.md
  seeds.md
  triage.md
  conclusion.md
  agents.md
  entries/
    a1.md
    a2.md
```

`<project>-<hash>` comes from the project's git root, or the current directory when there is no git root. Set `DEEP_SEEK_SWARM_HOME` to keep swarms somewhere else.

If the user has an `external_directory` permission rule set to `ask`, add an `allow` rule for the swarm home. Otherwise every agent write prompts.

## The helper script

`scripts/swarm.py` relative to this skill's directory does the mechanical parts: it creates the swarm directory, rebuilds the board from the entries and notes, reports which agents have answered, and removes finished swarms.

```
python3 scripts/swarm.py init <slug> --request "<the request>" --agent a1 --agent a2
python3 scripts/swarm.py render <slug>
python3 scripts/swarm.py status <slug>
python3 scripts/swarm.py clean <slug>
python3 scripts/swarm.py sweep --older-than 7d
```

`init` creates the swarm directory with an empty `entries/` folder, the request and the roster, then prints the path. `render` rebuilds `board.md` from the entries and notes and prints it. `status` prints how many agents answered, which are missing, how many claims arrived and how many searches came back empty. `clean` prints the conclusion, then deletes the swarm. `sweep` deletes swarms nobody has touched for a while. Both take `--dry-run`.

Run the script from inside the project. It works out the project from the git root, so a subdirectory works too.

## Cleaning up

Swarms sit outside the project, so they never leave files in a repository. Remove them when the run is done. After the reply, run `clean <slug>`. It prints the conclusion first, so the answer, evidence and dissent stay in the transcript after the files are gone. Skip `clean` when the user asks to keep the board, and tell them where it is.

Do not clean a swarm mid-run. Agents may still need to read the seeds or each other's entries.

Runs that were abandoned leave a swarm behind. `sweep --older-than 7d` removes them.
