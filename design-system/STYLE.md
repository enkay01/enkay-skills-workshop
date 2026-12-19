# Enkay design system style

Enkay is the local design system for every HTML document on this machine. Its spine comes from the Rune docs site at github.com/anomalyco/rune: black ground, hairline structure, Geist type and one blue accent. Figma sets the colour discipline. HelloInterview supplies the reading layout for tutorials. Udemy supplies card layering and spacing rhythm. Huawei supplies the dark metal hero.

Sources measured 18 December 2026:

- Rune at github.com/anomalyco/rune, commit 826c3ab: site/src/system/tokens.css, primitives.css, site.css, www/app/src/tokens.rs and demo renders.
- Figma home page, 1440px capture.
- Udemy home page, 1440px capture.
- HelloInterview System Design in a Hurry introduction, 1440px capture.
- Huawei Mate X6 UK page, 1440px capture.

## Feels

Dark, technical and editorial. A black ground, hairline structure and one blue accent. Long tutorials switch to a white paper theme with tinted callouts. Heroes read like a product film still: centred display type above one rendered metal object.

## Rules

- Ground. Dark uses #000 with #ededed ink. Light uses #ffffff with #161c24 ink. Secondary text is white at 62% on dark or #454f5b on light. Tertiary text stays above 6.1:1 on dark and 5.8:1 on light.
- One accent. Rune blue oklch(0.74 0.14 245) on dark and oklch(0.50 0.16 245) on light. It marks primary actions, focus rings, links and the active table of contents entry. Status colours stay inside callouts and pills.
- Type. Geist for UI and prose. Geist Mono for code, values and timestamps only. UI sizes run 11 to 16 on the 4px line-height grid. Tutorial prose is 16/28. Page titles are 40/48 at -0.025em. Hero display is 72/72 at -0.03em. Weight never drops below 400.
- Structure. Spacing uses 4, 8, 12, 16, 24, 32, 48, 64 and 96. Topbar is 52px, sidebar 264px, table of contents 220px, content 1120px and prose measure 36rem. Hairlines are translucent: 9% and 16% white on dark, 24% and 42% of #919eab on light.
- Shape and depth. Chips use 4px, controls 8px, cards and code blocks 12px, large panels 16px. Pills are only for small labels and status. Cards use one hairline and a flat fill. Control borders use --line-control for at least 3:1 against the ground and surfaces. Floating light panels use one soft shadow, 0 24px 70px rgb(0 0 0 / .10). A border and a shadow never share an element.
- Motion. 150ms for state changes, 200ms for base transitions, 250ms for opens, ease-out cubic-bezier(.2,.8,.2,1). Hover changes colour or border only. The hero float runs on a 7s loop and stops under prefers-reduced-motion.
- Heroes. Dark only. Put data-theme="dark" on a hero section inside a light page. Centred display type above one CSS-drawn chrome object with a gold #dbcaab glint and a blue radial wash. No stock photo and no placeholder.
- Tutorials. Light only, set with html data-theme="light". Three columns: 264px sidebar, reading column capped at 720px with 36rem prose, 220px on-this-page rail. Callouts use the HelloInterview tint set.

## Palette

| Token | Dark | Light | Role |
| --- | --- | --- | --- |
| --bg | #000000 | #ffffff | Ground |
| --surface-1 | white 3% | #f6f7f9 | Quiet panel, code fill, table hover |
| --surface-2 | white 6% | #eef0f3 | Hover fill, inline code |
| --surface-3 | white 10% | #e4e7ec | Strong fill, switch track |
| --surface-card | white 3% | #ffffff | Card fill |
| --fg | #ededed | #161c24 | Headings and primary text |
| --fg-2 | white 62% | #454f5b | Body text |
| --fg-3 | white 54% | #5c6773 | Metadata, hints, placeholders |
| --line | white 9% | #919eab 24% | Hairline dividers |
| --line-2 | white 16% | #919eab 42% | Strong decorative hairlines |
| --line-control | white 38% | #7b8794 | Input, secondary button, pager and switch borders at 3:1 or more |
| --accent | oklch(0.74 0.14 245), #54b3fd | oklch(0.50 0.16 245), #0067b7 | Primary action, focus, links |
| --accent-hover | oklch(0.8 0.14 245), #68c6ff | oklch(0.44 0.16 245), #0055a3 | Primary hover |
| --accent-ink | #000000 | #ffffff | Text on accent |
| --ok | oklch(0.76 0.10 175), #64c6ad | #195045 on #f1f7f6 | Success callout and pill |
| --warn | oklch(0.82 0.11 75), #eeba70 | #8a4b1f on #fdf8f3 | Warning callout and pill |
| --danger | oklch(0.70 0.17 25), #f66d67 | #b23a20 on #fcf4f2 | Error callout and pill |
| --info | oklch(0.80 0.07 245), #98c3e8 | #15448e on #f0f4fe | Info callout |
| --hero-gold | #dbcaab | #dbcaab | Hero object glint only |
| --shadow-panel | 0 24px 70px rgb(0 0 0 / .6) | 0 24px 70px rgb(0 0 0 / .1) | Floating panels only |
| --code-keyword | oklch(0.74 0.12 25) | #b23a20 | Syntax keyword |
| --code-string | oklch(0.84 0.06 80) | #6b4a12 | Syntax string |
| --code-call | oklch(0.84 0.045 235) | #15448e | Syntax call or attribute |

Contrast measured on the ground: dark fg 17.9:1, fg-2 7.8:1, fg-3 6.1:1, accent 9.2:1 with black text. Light fg 17.1:1, fg-2 8.3:1, fg-3 5.8:1, accent 5.8:1 with white text. Control borders: 3.4:1 dark on #000, 3.7:1 light on #ffffff. Callout pairs: ok 8.5:1, warn 6.4:1, danger 5.5:1, info 8.5:1.

## Type

Geist and Geist Mono are self-hosted from Rune's site fonts, both under the SIL Open Font License. The licence is in fonts/geist-OFL.txt. Weights 400, 500 and 600 are used. The variable files also carry heavier weights; below 400 is banned by the craft floor.

Swaps: Udemy Sans, Open Sans, Manrope, Figma Sans and Figma Mono are not used. Geist and Geist Mono replace all five to hold the two-family limit and keep an open licence.

| Token | Value | Use |
| --- | --- | --- |
| --text-11 | 500 11px/16px | Dense sidebar group labels |
| --text-12 | 400 12px/16px | Captions, hints, metadata |
| --text-13 | 400 13px/20px | Navigation, table headers, compact labels |
| --text-14 | 400 14px/22px | Default body and controls |
| --text-16 | 400 16px/26px | Ledes and larger controls |
| --text-20 | 500 20px/28px | Section headings |
| --text-28 | 500 28px/36px | Page headings on docs and small screens |
| --text-40 | 500 40px/48px | Page title on desktop |
| --text-44 | 500 44px/48px | Hero title below 760px |
| --text-72 | 500 72px/72px | Hero title on desktop |
| --text-prose | 400 16px/28px | Tutorial paragraphs at 1.75 leading |
| --text-prose-sm | 400 14px/24px | Callout body |
| --mono-12 | 400 12px/16px | Section meta, captions with values |
| --mono-13 | 400 13px/20px | Inline code, code blocks |

Tracking: --track-20 is -0.01em, --track-28 is -0.02em, --track-40 and --track-44 are -0.025em, --track-72 is -0.03em. Never go below -0.04em.

## Space, layout, shape

Spacing tokens run --space-1 4px, --space-2 8px, --space-3 12px, --space-4 16px, --space-5 24px, --space-6 32px, --space-7 48px, --space-8 64px, --space-9 96px. All margin, padding, gap and inset values sit on this scale.

Layout tokens: --topbar 52px, --sidebar 264px, --toc 220px, --content 1120px, --measure 36rem. Prose stays at 65 to 75 characters.

Radius tokens: --radius-1 4px chips and inline code, --radius-2 8px controls, --radius-3 12px cards and code blocks, --radius-4 16px large panels, --radius-pill 9999px small labels and status pills only. No card radius above 16px.

Motion tokens: --dur-fast 150ms, --dur-base 200ms, --dur-slow 250ms, --ease-out cubic-bezier(.2, .8, .2, 1), --ease-in cubic-bezier(.4, 0, 1, 1).

## What came from where

| Source | Gift to the system |
| --- | --- |
| Rune | Dark #000 ground, #ededed ink, translucent white surfaces and hairlines, Geist and Geist Mono self-hosted, 4px space scale, 36rem measure, 1120px content, 52px topbar, 264px sidebar, 12 to 16px type, blue oklch(0.74 0.14 245) accent, ease-out motion, focus and selection styling |
| Figma | Monochrome discipline: secondary ink at fixed opacity, 8px and 16px radii on panels, large soft panel shadow 0 24px 70px rgb(0 0 0 / .10), 0.18s ease-out state changes |
| Udemy | Layered cards on a quiet surface, white card fill, 4px spacing rhythm, clear section hierarchy, 0.15 to 0.25s transitions |
| HelloInterview | Light reading theme, #161c24 and #454f5b ink, #f1f7f6 #fdf8f3 #fcf4f2 #f0f4fe tint fills, #919eab 24% borders, 6 to 12px radii, 16px/1.75 prose, three-column tutorial layout with on-this-page rail, pill controls for small items, 0.15s transitions |
| Huawei | Dark full-bleed hero band, centred 72px medium display, #dbcaab gold highlight, one rendered 3D object in CSS, 12px cards, 0.3 to 0.5s ease transitions |

## Components

All snippets load tokens.css and components.css. Copy the markup, not the values.

| File | Classes | Use |
| --- | --- | --- |
| components/header.html | .site-header, .brand, .site-nav | Sticky topbar with brand, nav and one primary action |
| components/page-shell.html | .frame, .frame-sidebar, .frame-nav, .frame-content | App or docs shell with a 264px sidebar |
| components/hero.html | .hero, .hero-object, .hero-orb, .hero-ring | Dark metal hero band |
| components/button.html | .btn, .btn--primary, .btn--secondary, .btn--ghost, .btn--danger, .pill | Actions, sizes, disabled state, status pills |
| components/card.html | .card, .card-grid, .card-media, .card-foot | Content cards and linked cards |
| components/form.html | .form, .field, .input, .select, .textarea, .switch, .checkbox | Forms with hint, error, checkbox and switch |
| components/table.html | .table-wrap, .table | Data and token tables |
| components/footer.html | .site-footer | Footer with state line and links |
| components/tutorial.html | .tutorial, .tutorial-sidebar, .tutorial-main, .tutorial-toc, .pager | Light three-column tutorial page |
| components/callout.html | .callout, .callout--ok, .callout--warn, .callout--danger, .callout--neutral | Tinted notes and status messages |
| components/code-block.html | .code-block, .code-head, .code-copy, .tok-* | Code with header row, syntax colours and a working copy button |

sample.html at the system root uses the header, hero, cards, table, form, code block, callout and footer end to end.

copy.js powers the .code-copy button in code-block.html, tutorial.html and sample.html. Link it with defer when a document includes a copy button:

    <script src="file:///Users/iannkwocha/.agents/design-system/copy.js" defer></script>

## Use

Link the canonical CSS from any document using the absolute file URL for your home directory. On this machine that base is `file:///Users/iannkwocha/.agents/design-system/`. `make install` writes the right base into the global rule file for the current machine.

    <link rel="stylesheet" href="file:///Users/iannkwocha/.agents/design-system/tokens.css">
    <link rel="stylesheet" href="file:///Users/iannkwocha/.agents/design-system/components.css">

Dark is the default. For a long tutorial put data-theme="light" on the html element. A hero inside a light page keeps data-theme="dark" on its section. Keep values in tokens.css only. At 420px and below the header keeps the primary action and moves navigation to a scrollable second row. After writing or editing any HTML document, run:

    python3 ~/.agents/skills/design-floor/scripts/design_lint.py <file>

It must exit 0. Every finding is fixed or suppressed with a reason beside it.

## Avoid

These are the anti-targets for this system. The full catalog with causes and detectors is in BANS.md.

Purple, indigo or violet gradients, gradient text, glass blur, neon glow shadows and hard offset shadows. Eyebrow or kicker labels above headings, pill badges above a hero headline, decorative 01/02/03 numbering, fake browser dots, count-up numbers, typewriter headlines, stock hero to logos to features to testimonials to pricing to FAQ to CTA sequences, equal icon-card grids as page structure, fake proof, star rows, placeholder media, lorem ipsum and generic marketing copy. Extra accent hues such as Udemy purple or HelloInterview teal used outside status. More than two type families, system or licensed display faces, weights below 400, uppercase wide tracking, display type over 96px and tracking below -0.04em. Off-scale spacing, radii over 16px on cards, pills with large radii on buttons, borders stacked with shadows, side accent bars on rounded boxes, sketch SVG scenes, striped or grid backgrounds without a real canvas, unthemed browser selection, caret, scrollbars or focus rings, and middle dot separators in titles, metadata or footers.
