# Swarm workflow template

The orchestrator prepares `$PURGE_DIR/inventory.json` and `$PURGE_DIR/good-tests.json`. Each chunk in the inventory holds files and test names. The workflow runs the classify pass in parallel, then verifies every delete with a second cheap agent.

In OpenCode, run this as a workflow with the cheap model. In agy use helium subagents, in Codex use luna subagents. When the harness has no workflow tool, spawn the same briefs as parallel subagents and aggregate the JSON yourself.

```js
export const meta = {
  name: 'unit-purge-classify',
  description: 'Classify tests to keep, trim or delete, then verify deletes',
}

const chunks = args.chunks
const goodTests = args.goodTests || []
const model = args.model // opencode-go/deepseek-v4.1-flash or vercel/deepseek/deepseek-v4.1-flash-1214

const decisionSchema = {
  type: 'object',
  required: ['decisions'],
  properties: {
    decisions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['file', 'test', 'decision', 'reasonCode', 'reason', 'evidence', 'lines'],
        properties: {
          file: { type: 'string' },
          test: { type: 'string' },
          decision: { enum: ['keep', 'trim', 'delete'] },
          reasonCode: {
            enum: ['real_behavior', 'cannot_fail', 'types_prove_it', 'tests_framework', 'removed_feature_still_gone', 'duplicate', 'trim_noise'],
          },
          reason: { type: 'string' },
          lines: { type: 'string' },
          keepAssertions: { type: 'string' },
          dropAssertions: { type: 'string' },
        },
      },
    },
  },
}

const brief = (chunk) => `
You are classifying tests for deletion in this repository.

Read these test files: ${chunk.files.join(', ')}
Tests in scope: ${chunk.tests.join('; ')}

These are confirmed good tests and must never be deleted or trimmed:
${goodTests.length ? JSON.stringify(goodTests, null, 2) : 'none'}

For each test in scope read the test body and the code under test. Return one decision:
- keep: catches real behavior or a regression.
- trim: core assertion is useful but has extra assertions, setup, cases or snapshots. Say which assertions to keep and drop.
- delete: only when the reason is cannot_fail, types_prove_it, tests_framework, removed_feature_still_gone or duplicate.
Cite specific line evidence. Runtime validation of untrusted input is not types_prove_it. If unsure, keep.
`

const classification = await pipeline(chunks, (chunk) =>
  agent(brief(chunk), { label: chunk.id, model, schema: decisionSchema })
)

const allDecisions = classification.filter(Boolean).flatMap((r) => r.decisions)
const deletes = allDecisions.filter((d) => d.decision === 'delete')
const verifySchema = {
  type: 'object',
  required: ['results'],
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        required: ['file', 'test', 'verdict', 'reason'],
        properties: {
          file: { type: 'string' },
          test: { type: 'string' },
          verdict: { enum: ['confirm', 'reject'] },
          reason: { type: 'string' },
        },
      },
    },
  },
}

const verified = deletes.length
  ? await pipeline(deletes, (d) =>
      agent(
        `Another agent wants to delete this test. Verify the reason by reading the test and the code it exercises. Reject when the test can still catch a real regression or when the category is wrong.\n${JSON.stringify(d, null, 2)}`,
        { label: 'verify ' + d.file + ' ' + d.test, model, schema: verifySchema }
      )
    )
  : []

return { decisions: allDecisions, verified: verified.filter(Boolean).flatMap((v) => v.results) }
```

The orchestrator passes `args.chunks`, `args.goodTests` and `args.model` from files it writes before the run. Apply only deletes whose verdict is `confirm`; rejected deletes become keep. In workflow code, read the files through the harness tools before launching or pass them as args because workflow scripts have no filesystem access.
