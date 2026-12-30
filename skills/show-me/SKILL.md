---
name: show-me
description: Help the user understand the current topic visually with concise diagrams, code-shape sketches, focused HTML artifacts, and short live browser video captures.
---

Help the user understand the current topic of conversation visually. Skip the preamble and keep prose brief. Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```tsx
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or order, or when the user needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1)
  return `use the ${skillName} skill`
}
```

- For a visual UI, layout, state comparison, or concept too dense for Mermaid, write one focused HTML file — a diagram, an infographic, or a short slide deck, whichever fits the point. Match the product's colors, type, spacing, and components; use real labels and data; support desktop and mobile. Then open it for the user:

```
Bash(open path/to/show-me-{description}.html)
```

- For motion, 3D/WebGL scenes, animation cross-fades, or interactive state transitions where a static view loses the point, record a short `1280×720` H.264 `.mp4` with the bundled helper `scripts/record_demo.mjs` (installed at `~/.agents/skills/show-me/scripts/record_demo.mjs`). It resolves `playwright` from the current project, reuses cached Chromium binaries, enables hardware ANGLE Metal WebGL on macOS (pass `--software-gl` for SwiftShader), tears down `--start` dev servers by process group so Vite/Next never hang, encodes `.webm` to `.mp4`, and deletes temp files:

```bash
node ~/.agents/skills/show-me/scripts/record_demo.mjs \
  --url http://127.0.0.1:5173/lookdev.html \
  --start "npm run dev" \
  --ready "Boolean(window.__lookdevBench?.ready)" \
  --actions-json '[{"type":"wait","ms":1000},{"type":"click","selector":"[data-ctrl=\"clip\"] [data-val=\"Sidestep\"]"},{"type":"wait","ms":1500}]' \
  --out /path/to/demo.mp4
```

Action step types are `wait`, `click`, `key` (optional hold `ms`), `drag` (`from`/`to`/`steps`), and `eval`. For custom pacing, pass `--script drive.mjs` exporting `default async function(page, { sleep })`. Keep clips short (6 to 20 s), inspect the encoded `.mp4` with `read_file` before sharing, and embed or link the `.mp4` directly in your reply.

### guidance

Place each visual next to the short text it supports. Keep only the calls, files, props, states, and boundaries needed to answer the user's current question or the options to resolve the current discussion point.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your judgement and don't overwhelm the user.
