---
name: design-system
description: "Use before writing or editing any HTML document on this machine. Loads the Enkay local design system: tokens, components, STYLE.md and BANS.md, in dark or light theme, then requires the design lint check. Apply to landing pages, tutorials, docs, forms, tables, hero bands and any other HTML artifact."
---

# Enkay design system

The Enkay design system is the local source of truth for every HTML document on this machine. The repository holds the canonical files in `design-system/`, and `make install` links them to `~/.agents/design-system`.

## Before writing HTML

1. Read `~/.agents/design-system/STYLE.md` and `~/.agents/design-system/BANS.md`.
2. Link the canonical stylesheets by absolute file URL in the document head. Use the URL written in your global rule file; on this machine it is `file:///Users/iannkwocha/.agents/design-system/`:

       <link rel="stylesheet" href="file:///Users/iannkwocha/.agents/design-system/tokens.css">
       <link rel="stylesheet" href="file:///Users/iannkwocha/.agents/design-system/components.css">

   On another machine, run `make install` from the repository. It computes the URL from `HOME` and writes it into the global rule file for that machine.
3. Choose the theme. Dark is the default. Put `data-theme="light"` on `<html>` for long-form tutorials, and keep `data-theme="dark"` on a hero band inside a light page.
4. Use the tokens and the snippets in `~/.agents/design-system/components/` instead of inventing colours, type, spacing, radii, shadows or motion. The snippets cover header, page shell, hero, buttons, cards, form, table, footer, tutorial, callout and code block. `sample.html` shows them end to end.
5. When a code block has a copy button, include `<script src="file:///Users/iannkwocha/.agents/design-system/copy.js" defer></script>` using the same URL base as the stylesheets.
6. After writing or editing, run:

       python3 ~/.agents/skills/design-floor/scripts/design_lint.py <file>

   It must exit 0. Fix findings, or suppress a single line with `design-floor-disable-line <ID>` and a reason written beside it.

## Limits

- Keep values in `tokens.css`. Do not copy token values into documents.
- No second accent hue. Status tints stay inside callouts and pills.
- No eyebrow or kicker above a heading, no gradient text, no glass blur, no pill badge above a hero headline, no middle dot separators.
- The catalog in `BANS.md` is the full ban list. `STYLE.md` records the visual direction and source references.
