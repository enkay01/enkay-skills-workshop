---
name: design-system
description: "Use before writing or editing any HTML document on this machine. Loads the Enkay local design system: tokens, components, STYLE.md and BANS.md, in dark or light theme, then requires the design lint check. Apply to landing pages, tutorials, docs, forms, tables, hero bands and any other HTML artifact."
---

# Enkay design system

The Enkay design system is the local source of truth for every HTML document on this machine. The repository holds the canonical files in `design-system/`, and `make install` links them to `~/.agents/design-system`.

## Before writing HTML

1. Read `~/.agents/design-system/STYLE.md` and `~/.agents/design-system/BANS.md`.
2. Link the canonical stylesheets by absolute file URL in the document head. Use the URL written in your global rule file for this machine. On Windows it looks like `file:///C:/Users/you/.agents/design-system/`.

       <link rel="stylesheet" href="file:///Users/you/.agents/design-system/tokens.css">
       <link rel="stylesheet" href="file:///Users/you/.agents/design-system/components.css">

   Run `make install` from the repository on macOS or Windows. It computes the URL from your home directory and writes it into the global rule file for that machine.

   Pages served over HTTP, such as local dashboards, dev servers and preview servers, cannot load `file://` stylesheets. Link same-origin paths instead:

       <link rel="stylesheet" href="/design/tokens.css">
       <link rel="stylesheet" href="/design/components.css">

   Run `python3 ~/.agents/design-system/serve.py [root] [--port 8000]` to serve a folder with the `/design/` route, including `fonts/`. If one document must work both from file and over HTTP, put the `/design/` links after the `file://` links; the blocked set is ignored and duplicates are harmless.
3. Choose the theme. Dark is the default. Put `data-theme="light"` on `<html>` for long-form tutorials, and keep `data-theme="dark"` on a hero band inside a light page.
4. Use the tokens and the snippets in `~/.agents/design-system/components/` instead of inventing colours, type, spacing, radii, shadows or motion. The snippets cover header, page shell, hero, buttons, cards, form, table, footer, tutorial, callout, code block, workbench, canvas, controls, feedback and overlays. `sample.html` shows the page components end to end and links the app component snippets.
5. When a code block has a copy button, include `copy.js` with defer using the same URL base as the stylesheets: `<script src="file:///Users/you/.agents/design-system/copy.js" defer></script>` from file pages, or `<script src="/design/copy.js" defer></script>` from HTTP pages. Substitute the file URL base from the global rule file.
6. After writing or editing, run the linter on every HTML file and every app stylesheet:

       python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <file-or-folder>

   It must exit 0. Pass app CSS too, because an HTML-only run does not follow linked external CSS. Fix findings, or suppress a single line with `ui-workflow-disable-line <ID>` and a reason written beside it.

## Limits

- Keep values in `tokens.css`. Do not copy token values into documents.
- No second accent hue. Status tints stay inside callouts and pills.
- No eyebrow or kicker above a heading, no gradient text, no glass blur, no pill badge above a hero headline, no middle dot separators.
- Selection and status never rely on colour alone: use aria-pressed or aria-current, a ring or outline, and a visible text label. Skeletons hold text and controls only, never pictures.
- The catalog in `BANS.md` is the full ban list. `STYLE.md` records the visual direction and source references.
