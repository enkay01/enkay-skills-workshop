---
name: unit-purge
description: "Purge slow, flaky and junk tests from a repository and open one PR with before and after numbers. Use when the user asks to purge tests, cut test or CI time, find flaky tests, delete worthless tests, audit a test suite, or invokes unit-purge. Measures a 10-run local baseline and CI wall time, marks good tests from the last 30 days of real failures, classifies the rest as keep, trim or delete with a swarm of cheap agents, then verifies and ships a PR."
---

# Unit purge

The deliverable is one pull request with before and after numbers. Before touching a test, record how long the full suite takes, how long CI takes, and how often CI fails without a code or test reason. After the purge, run the suite 10 times again and measure CI again. If CI wall time did not drop, find what holds it up and fix that in the same PR.

## Rules

- Good tests stay. A test that caught a real mistake on a pull request or in local agent use in the last 30 days is a good test. The swarm may classify it keep, and no other step may trim or delete it.
- Run the full suite 10 times before any edit and 10 times after the edit. Use the baseline script so the numbers come from the same method.
- Do not call a CI win without a new CI run of the branch. Local time alone is not CI wall time.
- Make one branch and one PR. Keep the purge, the good-test evidence and any CI bottleneck fix in that PR.
- Use small cheap subagents for classification. In OpenCode use opencode-go or vercel DeepSeek, in agy use helium subagents, and in Codex use luna subagents. Never burn a large model on routine classification.
- Keep scratch files outside the repository, for example under `${TMPDIR:-/tmp}/unit-purge-<repo>/`. Only the purge edits, the PR and the report in the PR body live in git.
- Repos without CI skip GitHub Actions and Vercel inspection. Their history audit uses local agent session history only, and their before and after numbers are local suite time and test counts.

## Step 0: Find the test command and CI shape

1. Read the repository files that name tests and CI: `package.json`, `Makefile`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `.github/workflows/`, `vercel.json`, `.vercel/`, and the README.
2. Write down the exact full-suite command, the typecheck command and the lint command. The full suite is the command CI runs for tests, not a single file.
3. Choose a JUnit or JSON test reporter if the framework has one. JUnit XML gives per-test flake detection and test counts. Pass the reporter flag only to the baseline runs or through an env variable the test command reads.
4. Detect CI: GitHub Actions when `.github/workflows/` holds workflow files, Vercel when `vercel.json` or a linked `.vercel/` exists, otherwise no CI.

Make the scratch directory:

```bash
mkdir -p "${TMPDIR:-/tmp}/unit-purge-$(basename "$(git rev-parse --show-toplevel)")"
```

Call that path `$PURGE_DIR` below. Never commit it.

## Step 1: Baseline before edits

### Run the full suite 10 times

```bash
python3 ~/.agents/skills/unit-purge/scripts/baseline.py run \
  --runs 10 --warmup 1 \
  --cmd "<full test command>" \
  --junit-glob "<glob for junit xml files, optional>" \
  --out "$PURGE_DIR/before.json"
```

Record from `before.json`: median and p90 suite time, pass rate, test count, flaky tests (tests that pass in some runs and fail in others), and always failing tests. A suite that fails during baseline has a real failure or a broken environment. Fix the environment or report the pre-existing failure before classifying tests; do not count a pre-existing broken test as a flake.

### Measure CI wall time and no-good failure rate

| CI shape | What to run |
| --- | --- |
| GitHub Actions | `python3 ~/.agents/skills/unit-purge/scripts/ci_baseline.py --days 30 --out "$PURGE_DIR/ci-before.json"` reads the last 30 days of runs with `gh`. |
| Vercel | `VERCEL_TOKEN=... python3 ~/.agents/skills/unit-purge/scripts/ci_baseline.py --provider vercel --days 30 --out "$PURGE_DIR/ci-before.json"`, or inspect `vercel ls` and `vercel inspect <url> --logs` when no token exists. |
| No CI | Do not inspect GitHub or Vercel. Record `CI: none` and continue to the session history audit. |

CI wall time is the median and p90 run duration for successful runs on the default branch and on pull requests. Failure rate is failed runs divided by finished runs. A failure has no good reason when a rerun of the same commit passes, or the failed log shows a runner, network, cache, timeout or setup failure with no failing test assertion. The script counts rerun candidates by matching workflow and commit where a failed run is followed by a successful run. Read the failed logs before counting any other failure as no-good. Keep the evidence path and run URL.

Store the baseline in `$PURGE_DIR/before.json` and `$PURGE_DIR/ci-before.json`. Do not edit tests yet.

## Step 2: Mark good tests from history (last 30 days)

Read failures from real pull requests and local agent use in the last 30 days.

### CI failures in real pull requests (skip when there is no CI)

1. List recent pull requests and their checks: `gh pr list --state all --search "updated:>=$(date -v-30d +%Y-%m-%d)" --limit 100 --json number,title,url,updatedAt,headRefName` (GNU date: `date -d '30 days ago' +%Y-%m-%d`).
2. Find failed checks and their logs: `gh run list --created ">=$(date -v-30d +%Y-%m-%d)" --limit 500 --json databaseId,workflowName,conclusion,headSha,headBranch,event,url`, then `gh run view <id> --log-failed`.
3. Keep failures where a test failed because the code was wrong, and the same pull request then fixed the code or added the test for a real bug. A test that failed on a change and passed after the code fix is a good test. A test that failed because of a runner outage, timeout, cache miss or flaky clock is not a good test; record it as a flake to fix.
4. For each good test record the test file, test name, run or pull request URL, commit, and one line on what it caught.

### Local agent use (all repos, and the only history audit when there is no CI)

```bash
python3 ~/.agents/skills/unit-purge/scripts/session_audit.py \
  --days 30 --cwd "$(git rev-parse --show-toplevel)" \
  --out "$PURGE_DIR/session-history.json"
```

Add `--all` when the user wants history from every project on the machine. The script reads OpenCode sessions (sqlite database and old JSON storage), Claude sessions and Codex sessions. It returns candidate sessions where a test run failed and file edits followed. Read each candidate's evidence. A candidate is a good test only when the failure came from our code and an edit fixed it. A candidate where the agent edited the test to match wrong code, or where the failure was environmental, is not a good test.

Write `$PURGE_DIR/good-tests.json` with an entry per confirmed good test:

```json
{
  "file": "src/auth/session.test.ts",
  "test": "rejects an expired token",
  "evidence": "PR #412 run 123456, commit abc1234, or session ID",
  "caught": "expired token was accepted after the clock change"
}
```

An empty good-tests list is valid, but say so and show what history you checked.

## Step 3: Inventory the tests

List every test case with its file and name. Use the framework's JSON reporter or JUnit output, or parse test files when the framework has no list mode. Exclude the good tests from classification input and pass their names to every swarm agent so they are never proposed for deletion.

Group the remaining tests into chunks of about 5 to 15 tests, keeping one file or one small area together. Write `$PURGE_DIR/inventory.json` with one object per chunk:

```json
{ "id": "chunk-01", "files": ["src/auth/session.test.ts"], "tests": ["..."] }
```

## Step 4: Classify with a cheap agent swarm

Run a workflow with parallel cheap agents, one per chunk, using the template in `references/swarm-workflow.md`. Pick the model by harness:

| Harness | Cheap agent model |
| --- | --- |
| OpenCode | `opencode-go/deepseek-v4.1-flash` first, `vercel/deepseek/deepseek-v4.1-flash-1214` when the first is unavailable |
| agy (Antigravity) | helium subagent |
| Codex | luna subagent, `openai/gpt-6-luna` or the fast variant when it is the available one |

Look up the live model id with the harness model list before launching. Do not silently move to a large model when a cheap one fails; retry or report the model outage, then run the same brief yourself if no cheap agent can run.

Each agent reads the test files, the code under test and the good-tests list. It returns one decision per test:

| Decision | Meaning |
| --- | --- |
| `keep` | The test catches a real behavior or regression. Leave it untouched. |
| `trim` | The core assertion has value, but the test has extra assertions, excessive setup, duplicate cases or brittle snapshots. Keep the useful assertion and remove the rest. |
| `delete` | The test gives no protection. Name the reason below. |

Only delete when one of these holds:

- `cannot_fail`: no assertion, a swallowed assertion, a tautology, a conditional assertion that never runs, or the code under test is fully mocked so the test only calls its own mock. The test cannot fail when our code breaks.
- `types_prove_it`: the test repeats what the TypeScript or other static type checker already rejects at compile time, such as asserting the type of a statically typed value or testing compile errors already covered by typecheck. Runtime validation of untrusted input is not this category.
- `tests_framework`: the test checks library or framework behavior, for example React state updates, Express routing, Zod parsing or standard library functions, without our logic in the assertion.
- `removed_feature_still_gone`: the test asserts an old endpoint 404s, an old export is undefined, or a removed module stays absent. Delete it unless a live contract requires the absence.
- `duplicate`: another kept test in the same file covers the exact same behavior with equal or stronger assertions. Keep the stronger test and name it in the evidence.

Every decision includes file, test name, decision, reason code, a short reason and line evidence. A delete must cite the specific lines that make it junk. A trim must say which assertions to keep and which to drop. Good tests stay keep; if an agent marks one delete or trim, discard that decision.

Run a second cheap agent pass over every delete decision. It reads the cited test and code and returns `confirm` or `reject` with a reason. Only confirmed deletes are applied. Rejected deletes become keep. Trims do not need a second pass when they keep the core assertion; check them in review.

## Step 5: Apply decisions

Work on a fresh branch: `git switch -c unit-purge`.

- For delete, remove the test case. Remove fixtures, helpers, imports and mock files only when nothing else uses them. Search before deleting shared helpers.
- For trim, remove redundant assertions, setup, cases and snapshots without weakening the core assertion. If a trim would leave the test unable to fail, keep it instead.
- Fix flaky tests that catch real behavior: remove time, network, order and random seed dependence. Delete a flaky test only when it also qualifies as junk under the categories above.
- Do not change production behavior in this step.

## Step 6: Verify after edits

Run the same full suite 10 times with the same command and reporter:

```bash
python3 ~/.agents/skills/unit-purge/scripts/baseline.py run \
  --runs 10 --warmup 1 \
  --cmd "<full test command>" \
  --junit-glob "<same junit glob>" \
  --out "$PURGE_DIR/after.json"

python3 ~/.agents/skills/unit-purge/scripts/baseline.py compare \
  "$PURGE_DIR/before.json" "$PURGE_DIR/after.json"
```

Also run typecheck and lint. All kept and trimmed tests must pass in all 10 runs. Every good test must still exist and pass; check the good-tests list file by file. If a good test is missing or failing, restore it before opening the PR.

## Step 7: CI wall time gate

Commit the purge, push the branch and open the pull request with the numbers you have so far. Wait for the branch CI run to finish, then record its wall time for the same job or jobs as the baseline. Re-run `ci_baseline.py` or read the new run's timing.

If CI wall time did not drop, profile what holds it up before updating the PR:

1. Compare queue time and run time. A run waiting for a runner is not fixed by deleting tests; narrow `runs-on`, concurrency groups or triggers instead.
2. Read job and step durations from the run (`gh run view <id> --json jobs` and the Actions job timing API, or the Vercel build log).
3. Look at the largest step. Common blockers are install and cache misses, a serial build, a slow setup step, browser downloads, service containers, an unpinned runner image, a single slow test file, or one job that runs the whole matrix serially.
4. Fix the bottleneck in the same PR. Examples: cache dependencies keyed on the lockfile, split the slowest job into a parallel matrix or shards, add a path filter so docs-only changes do not run tests, cancel superseded runs with a concurrency group, disable a slow reporter or coverage step on test-only runs. Keep test coverage intact.
5. Push the fix, wait for CI again and measure the wall time until it drops or the remaining time is explained by work outside tests and the user accepts that limit.

For a repo with no CI, skip this gate. The before and after numbers are the local 10-run median and p90, plus test count and flake count.

## Step 8: One PR with before and after numbers

Update the PR body with a table and short evidence sections:

```markdown
## Unit purge

| Metric | Before | After | Change |
| --- | --- | --- | --- |
| Test cases | N | N | -N |
| Suite median (10 runs) | Ns | Ns | -N% |
| Suite p90 (10 runs) | Ns | Ns | -N% |
| Flaky tests | N | N | -N |
| CI wall time median | Ns | Ns | -N% |
| CI wall time p90 | Ns | Ns | -N% |
| CI failures with no good reason (30 days) | N | N | -N |

### Good tests protected
- `path` test name: what it caught, with PR/run/session evidence.

### Deleted (N)
- `cannot_fail`: ...
- `types_prove_it`: ...
- `tests_framework`: ...
- `removed_feature_still_gone`: ...
- `duplicate`: ...

### Trimmed (N)
- ...

### CI bottleneck fix
What held wall time and what changed, with run links and before/after job time. Write "none, wall time dropped" when that is true.
```

Wait for the PR checks to pass. Reply to the user with the PR link, the before and after table, the number of good tests protected, and what held CI time when it needed a fix. Do not open a second PR for the CI fix.
