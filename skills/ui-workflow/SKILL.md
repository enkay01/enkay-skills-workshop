---
name: ui-workflow
description: "Coordinated UI and site-suite workflow replacing design-floor. Organizes reference capture, taste extraction, design-system memory, selective blind bar iteration, mode-routed anti-slop cleanup, motion polish, deterministic linting (design_lint.py), and periodic convergence across three cadences. Use when building, redesigning, auditing, or polishing a suite of sites, a web app, a landing page, a dashboard, docs, or an HTML artifact."
---

# UI workflow

This skill replaces `design-floor` and coordinates the full frontend stack under one clear order of work. Each concern has one owner so tools do not fight each other.

## Check dependencies first

Run the dependency check before starting a new suite or when a step names a skill you have not verified on this machine:

```bash
python3 ~/.agents/skills/ui-workflow/scripts/ensure_deps.py
```

By default it reports which core and optional skills are installed across `~/.agents/skills/` and this repository's `skills/`. Pass `--install` to fetch missing core external skills (and link local repo skills), `--install --optional` to include optional add-ons, or `--install --dry-run` to preview commands first.

Two tools in the workflow are not installed via `ensure_deps.py`:

- `openui.lol` (`https://github.com/21ar/open-ui`) is an interaction and motion reference repository (`guides/index.json` and per-pattern `DESIGN.md` files), not a skill package. Read specific pattern guides when planning interaction physics.
- `/converge` sets `disable-model-invocation: true`. The user invokes it directly when ready for a convergence pass.

## Single ownership map

Do not run competing tools on the same job.

| Concern | Single owner | Skip or keep out |
| --- | --- | --- |
| Strict TypeScript | `/anti-slop-ts` (vendored Oxlint plugin) | Adding it after thousands of lines already exist |
| Interaction and motion references | `openui.lol` (`21ar/open-ui`) | Inventing custom gesture/transition physics from scratch |
| Visual tokens and feel | `/extract-taste` (plus `/refine-taste` to make it your own) | `ui-ux-pro-max-skill` whenever you already have real references (template generators fight extracted tokens) |
| Product and design memory | `/impeccable init` (`PRODUCT.md`) and `/impeccable document` (`DESIGN.md`) | Writing a parallel style guide by hand |
| Blind quality bar (flagship only) | `/gauntlet-loop` against one named, fetchable live URL | Running a gauntlet on secondary or internal pages |
| UI cleanup, `Operate` mode | `/unslop-ui` + `/impeccable audit` | Stacking `design-anti-slop` on top of `/unslop-ui` |
| UI cleanup, `Persuade` / `Experience` mode | `/impeccable critique` + `/impeccable audit` | Stacking `/unslop-ui` on an expressive campaign page |
| UI cleanup, `Read` mode | Enkay `design-system` (for local HTML) or suite tokens + `/impeccable audit` + `/unslop-ui` copy/type checks | Persuade hero theatrics on documentation |
| Motion authoring and audit | `emil-design-eng` (new motion) and `improve-animations` (audit existing motion) from `emilkowalski/skills` | Competing motion passes via `impeccable animate` |
| Platform mechanics | `platform-floor` (`platform_lint.py` + live expectations walk) | Hand-rolled modals, scroll locks, or unguarded motion |
| Deterministic lint floor | `impeccable detect` (via hooks or CLI), `extract-taste` `measure.mjs check`, and `design_lint.py` | Writing redundant custom visual slop linters |
| Suite entropy reduction | `/converge` in a fresh git worktree (user-invoked) | Rewriting architecture inline during feature work |

`design-anti-slop` (`prathameshagrawal/design-anti-slop`) is optional and off by default because `impeccable detect`, `design_lint.py`, `/impeccable critique`, and `/unslop-ui` already cover its rule surface. Only use it if the user explicitly asks for a second post-generation landing-page audit.

## Three cadences

### 1. Once per suite (foundation)

Run these steps once when establishing a new site suite or shared frontend system:

1. Verify installed skills with `python3 ~/.agents/skills/ui-workflow/scripts/ensure_deps.py`.
2. Scaffold the repository and run `/anti-slop-ts` immediately so Oxlint enforces strict TypeScript from commit one.
3. Run `/impeccable init` to capture durable product truth in `PRODUCT.md`.
4. Capture one primary visual reference with `/extract-taste` (into `taste/<slug>/`) and pull interaction/motion notes from `openui.lol` (`21ar/open-ui`). If the visual system should diverge from the reference, run `/refine-taste` before extracting tokens into app code.
5. Build the shared tokens and flagship template from the extracted `:root` values and component CSS.
6. Run `/impeccable document` after the real tokens and first template exist, so `DESIGN.md` documents real code rather than placeholders.
7. Enable `$impeccable hooks on` for automatic post-edit detection on supported harnesses (Claude Code, Codex, Cursor, Copilot, Grok, Hermes). On Gemini and Antigravity, no per-edit detector hook runs, so plan to run `impeccable detect` manually at the end of each UI pass.

### 2. Per site or page (build loop)

1. **Name the surface mode first.** Pick one of four modes from the surface itself, not the company:
   - `Operate`: dashboards, tables, forms, settings, editors, admin tools.
   - `Persuade`: landing pages, campaigns, marketing, pricing.
   - `Experience`: portfolios, galleries, interactive showcases.
   - `Read`: docs, guides, tutorials, changelogs, standalone local HTML artifacts.
2. **Optional flagship gauntlet.** For the suite's flagship template or main landing page, use `/gauntlet-loop` against one named, fetchable live URL. Skip `/gauntlet-loop` on secondary pages so iteration stays fast.
3. **Build on the locked tokens.** Reuse `DESIGN.md`, `taste/<slug>/`, or (for local HTML documents) `~/.agents/design-system/` via `design-system`. Keep spacing on the 4px scale, text weights at 400 or above, contrast at 4.5:1 for body and 3:1 for large text and control borders, at most two font families, and one elevation mechanism per element (border or shadow, never both).
4. **Run mode-routed cleanup.**
   - `Operate`: run `/unslop-ui` (all 30 rules and final checks), then `/impeccable audit` for accessibility, responsiveness, and performance.
   - `Persuade` or `Experience`: run `/impeccable critique` and `/impeccable audit`.
   - `Read`: check prose measure (65 to 75 characters), heading hierarchy, and plain copy with `/unslop-ui` copy/type checks plus `/impeccable audit`.
5. **Run one motion pass.** Use `emil-design-eng` when authoring new transitions or micro-interactions, and `improve-animations` when reviewing or fixing existing motion. Keep reduced-motion fallbacks intact.
6. **Run deterministic checks and inspect renders.**
   - Run the local HTML/CSS/component floor linter:
     ```bash
     python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <paths>
     ```
   - On harnesses without per-edit Impeccable hooks (such as Gemini or Antigravity), run the Impeccable detector once over touched files:
     ```bash
     ~/.agents/skills/impeccable/scripts/impeccable detect <paths>
     ```
   - When `platform-floor` is installed and the surface has interactive overlays, forms, theming, or auth, run `python3 ~/.agents/skills/platform-floor/scripts/platform_lint.py <paths>` and walk its live expectations.
   - When a `taste/` canvas was created or edited, run `node ~/.agents/skills/extract-taste/measure.mjs check taste/<slug>/index.html <tmp>`.
   - Inspect rendered screenshots at shipping desktop and mobile widths before declaring the page done.

### 3. Periodic suite maintenance (every 2 to 3 shipped sites)

Architectural entropy creeps in across sibling sites: duplicated shells, drifting token values, parallel button or form components, and stale helpers. Every 2 to 3 shipped sites, ask the user to run `/converge` in a fresh git worktree cut from mainline to consolidate canonical modules, delete replaced implementations, and lock anti-regression checks.

## Using design_lint.py

`scripts/design_lint.py` carries the full deterministic rule catalog migrated from `design-floor`: 18 slop markers (`S001` through `S018`, where 6 or more distinct rules flag a template verdict) and 6 craft-floor checks (`C001` through `C006`).

- Run: `python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <file-or-folder>` (pass app stylesheets alongside HTML because HTML-only scans do not follow linked CSS).
- Flags: `--list-rules` prints the catalog; `--format json` outputs structured JSON; `--config <path>` loads a custom config (defaults to `ui-workflow.json`, falling back to `design-floor.json`).
- Exit codes: `0` clean, `2` findings, `1` usage error.
- Inline suppressions require a reason beside the marker: `ui-workflow-disable <ID>` (file), `ui-workflow-disable-line <ID>` (same line), or `ui-workflow-disable-next-line <ID>` (next line). Existing `design-floor-disable*` comments remain supported for backward compatibility.

## Constraint

Never narrate obedience to this skill, its rules, or any checklist inside a generated site, page, or artifact.
