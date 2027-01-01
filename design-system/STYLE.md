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

Workbench tokens: --workbench-rail 216px, --workbench-inspector 344px, --workbench-rail-collapsed 56px. Override them on one .workbench to resize that instance. The workbench stacks at 920px and tightens its side columns at 1080px.

Control and row tokens: --control-sm 32px, --control-md 40px, --control-lg 48px, --row-sm 32px, --row-md 40px, --row-lg 48px. These are named so nobody reaches for --space-9, which is 96px, when they want a control height.

Layering tokens: --z-base 0, --z-raised 10, --z-sticky 20, --z-drawer 40, --z-tour 50, --z-toast 60, --z-tooltip 70. Components use these names instead of raw z-index numbers.

Radius tokens: --radius-1 4px chips and inline code, --radius-2 8px controls, --radius-3 12px cards and code blocks, --radius-4 16px large panels, --radius-pill 9999px small labels and status pills only. No card radius above 16px.

Floating surfaces: --surface-float is #151a22 on dark and #ffffff on light. Floating surfaces use --shadow-panel with no border. Outlined surfaces use one hairline with no shadow. A focus ring or selection ring is not a border.

Canvas tokens: --canvas-bg, --canvas-grid, --canvas-label-bg, --canvas-label-fg, --canvas-kbd-bg. Canvas labels, hints and leader lines keep the dark scrim and light ink in both themes so they stay legible over light or dark canvas content.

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
| components/button.html | .btn, .btn--primary, .btn--secondary, .btn--ghost, .btn--danger, .btn--icon, .btn--toggle, .pill | Actions, sizes, icon-only, pressed state, disabled state, status pills |
| components/card.html | .card, .card-grid, .card-media, .card-foot | Content cards and linked cards |
| components/form.html | .form, .field, .input, .select, .select--sm, .textarea, .switch, .checkbox | Forms with hint, error, checkbox and switch. .select draws its own chevron |
| components/table.html | .table-wrap, .table | Data and token tables |
| components/footer.html | .site-footer | Footer with state line and links |
| components/tutorial.html | .tutorial, .tutorial-sidebar, .tutorial-main, .tutorial-toc, .pager | Light three-column tutorial page |
| components/callout.html | .callout, .callout--ok, .callout--warn, .callout--danger, .callout--neutral | Tinted notes and status messages |
| components/code-block.html | .code-block, .code-head, .code-copy, .tok-* | Code with header row, syntax colours and a working copy button |
| components/workbench.html | .workbench, .workbench-rail, .workbench-main, .workbench-toolbar, .workbench-surface, .workbench-transport, .workbench-inspector, .pane-header, .pane-toolbar, .inspector-body, .inspector-section | Three-region editor shell with rail list, toolbar, canvas surface, transport bar and inspector |
| components/canvas.html | .canvas-stage, .viewport-frame, .canvas-overlay, .canvas-label, .canvas-hint, .canvas-empty, .canvas-loading, .preview-card, .selection-handle | Live canvas and viewport family with labels, hints, empty and loading states |
| components/controls.html | .segmented, .slider-field, .number-field, .property-grid, .select--sm, .swatch-picker, .color-input, .surface--floating | Segmented control, sliders, numeric fields, swatches and elevation utilities |
| components/feedback.html | .status, .empty-state, .loading-state, .toast-region, .toast | Status dots, empty and loading states, transient notifications |
| components/overlays.html | .drawer, .tour-card, .tour-target, .tour-backdrop | Help drawer, guided tour card and target highlight |

sample.html at the system root uses the header, hero, cards, table, form, code block, callout and footer end to end, and links the app component snippets.

copy.js powers the .code-copy button in code-block.html, tutorial.html and sample.html. Link it with defer when a document includes a copy button:

    <script src="file:///Users/you/.agents/design-system/copy.js" defer></script>

Use the file URL base from the global rule file on this machine. It is a `file://` URL to your home directory's `.agents/design-system` folder, for example `file:///C:/Users/you/.agents/design-system/` on Windows.

## App and workbench components

These families serve editors, canvases, inspectors and dense tools. The page shell .frame stays the right container for docs and content. Use .workbench when the screen needs three independently scrolling regions: a compact rail, a flexible work area and a contextual inspector.

**Workbench.** .workbench-rail scrolls on its own, .workbench-surface scrolls inside the main column, and .inspector-body scrolls inside the inspector. .workbench-surface--flush removes padding and overflow for a canvas that fills the surface. Override --workbench-rail, --workbench-inspector or --workbench-height on one workbench. With a site header above it, set --workbench-height to calc(100dvh - var(--topbar)). Below 1080px the side columns tighten to 188px and 300px. Below 920px every region stacks and the page scrolls normally. .workbench--rail-collapsed shrinks the rail to 56px; rail labels are hidden, so every control keeps a visible icon and an accessible name, and nav text sits in a span.

**Canvas and viewport.** .canvas-stage needs a height from its parent: a flex workbench surface, a .viewport-frame, or an explicit min-height. Focusable canvases take tabindex="0" so the accent focus ring shows. .viewport-frame uses --viewport-ratio with modifiers --16x9, --9x16, --1x1 and --free. .canvas-overlay and .canvas-label ignore pointer events by default. Labels come in neutral, accent, warn and selection tones. Selection never relies on colour alone: --selection adds a 2px accent ring, and .selection-handle is a 24px pointer target around a 12px square positioned at a corner with translate(-50%, -50%). Leader lines have a light core and dark outline so they read on any canvas. Hints are one line of keyboard and pointer copy. Empty and loading overlays carry real copy, and every empty state offers a recovery action instead of a grey placeholder. .preview-card uses a hairline, not a shadow.

**Transport.** .transport and .workbench-transport hold a play toggle, optional step and loop buttons, .time-readout values in tabular Geist Mono and a styled .time-slider. Icon-only controls use .btn.btn--icon with an aria-label; use a labelled .btn when no icon is drawn. .timeline-note hides below 720px.

**Segmented control and toggles.** .segmented holds .btn items whose aria-pressed attribute is the state; never use a visual-only .is-active class. For a single choice exactly one button is true. Independent switches use .btn--toggle with aria-pressed. Sizes follow the button scale, .segmented--full stretches across a pane, items wrap, and .btn:disabled handles unavailable choices. Icon-only buttons require aria-label.

**Sliders, number fields and property grids.** A .slider-field pairs a .slider-head label and a live .slider-value output, then a range input and optional hint or reset row. The app script updates the output text and sets --fill on the input to the value percentage. The input is 24px tall for pointer use and supports arrow keys. .number-field wraps a compact numeric input with a .number-unit suffix or prefix; use .number-unit--prefix before the input, keep min, max and step on the input, and add .number-field--md to match the default control height. .property-grid gives two columns, --3 gives three, and .field--full spans the row. Use .property-grid inside panels and the spacious .form for page forms.

**Select.** .select is self-contained: it draws its chevron from the text colour tokens and needs no wrapper or inline SVG. .select--sm is the compact height for toolbars and inspector rows.

**Option list.** .option-row is a full-width button with .option-dot, .option-text, .option-title, .option-meta and an optional .option-badge count. Set --dot on the dot to give it a leading colour. State uses aria-pressed or aria-current. Rows default to --row-md; .option-list--compact uses --row-sm and .option-list--comfortable uses --row-lg. .option-list--bordered adds a hairline frame and .option-list--scroll caps the height and scrolls.

**Disclosure.** .disclosure is native details and summary with a drawn chevron that rotates when open. Independent sections stay open together by default. Use exclusive opening only when the panels are mutually exclusive. Put an optional count or status in .disclosure-meta and content in .disclosure-body.

**Status.** .status pairs a .status-dot with a text label. Tones are --ok, --warn, --danger, --info and --neutral. Add --busy for saving or connecting; the dot pulses and the reduced-motion rule stops the animation. Label the state in words for online, offline, connecting, saving, saved and unsaved. Colour is never the only meaning.

**Toast.** .toast-region is fixed above other overlays at --z-toast. Use role="status" for confirmations and role="alert" for errors. Confirmations dismiss after 4 seconds; errors stay until dismissed. Never move focus into a toast. Add .is-visible to show it and remove the element or the class to hide it. Show one toast at a time; stack only when the stack is deliberately designed. Reduced motion removes the transform and fade.

**Drawer.** .drawer styles the native dialog element as a panel fixed to the right, or the left with .drawer--left. Call show() for a non-modal help panel beside the work; call showModal() for a modal sheet, which gives the ::backdrop scrim, Escape close and focus return for free. The panel uses the floating shadow only, with a .pane-header, scrollable .drawer-body and optional .drawer-foot actions. Below 640px it becomes a bottom sheet.

**Guided tour.** .tour-card is a floating card holding .tour-head, .tour-step with real step counts, skip, .tour-title, .tour-text and .tour-actions. Add .tour-card--right or .tour-card--top to move it away from the target; below 640px it spans the bottom of the screen. .tour-target adds an accent ring to the current target. For a dimmed page add .tour-backdrop and .tour-target--lift on the target, and keep the card after the target in the DOM. Card motion respects reduced motion.

**Empty and loading states.** .empty-state has an optional drawn .empty-icon, .empty-title, .empty-text and .empty-actions. Write specific copy and offer the recovery action. .loading-state uses .skeleton-line and .skeleton-control only for text and control placeholders, never for images, renders or media. .spinner is the small rotating indicator for inline busy states.

**Colour.** A .swatch button takes its fill from the --swatch custom property, so colour values stay on the element as data. Selected swatches use aria-pressed and get an accent ring plus a stronger border, never colour alone. .swatch--alpha lays the fill over the --swatch-checker token. .color-input styles the native colour input, and .color-field pairs it with a hex .input.

**Floating surface and elevation.** .surface--floating uses --surface-float and --shadow-panel with no border. .surface--outlined uses one hairline with no shadow. Declare one or the other, never both on the same element.

## Use

Link the canonical CSS from any document using the absolute file URL for your home directory. Use the base URL written in the global rule file for this machine. `make install` writes the right base into that file on macOS and Windows.

    <link rel="stylesheet" href="file:///Users/you/.agents/design-system/tokens.css">
    <link rel="stylesheet" href="file:///Users/you/.agents/design-system/components.css">

Chrome blocks those `file://` stylesheets when a page is served over HTTP, which is how local dashboards, dev servers and preview servers run. Pages loaded from HTTP link a same-origin route instead:

    <link rel="stylesheet" href="/design/tokens.css">
    <link rel="stylesheet" href="/design/components.css">
    <script src="/design/copy.js" defer></script>

Run the helper to serve any folder with that route:

    python3 ~/.agents/design-system/serve.py [root] [--port 8000]

It serves the folder and maps `/design/` to the installed design system, including `fonts/`. To add the route to an existing standard-library Python server, import `serve_design` from `serve.py` and call it for paths that start with `/design/`. When one document must work both from file and over HTTP, list the `file://` links first and the `/design/` links after them. Browsers ignore the blocked set and the duplicate rules are harmless. Keep the matching `file://` or `/design/` base for `copy.js`.

Dark is the default. For a long tutorial put data-theme="light" on the html element. A hero inside a light page keeps data-theme="dark" on its section. Keep values in tokens.css only. At 420px and below the header keeps the primary action and moves navigation to a scrollable second row. After writing or editing any HTML document or app stylesheet, run the linter on every file or on the folder:

    python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <file-or-folder>

It scans HTML, CSS and component script files. Pass app stylesheets as well as HTML, because an HTML-only run does not follow linked external CSS. It must exit 0. Every finding is fixed or suppressed with a reason beside it.

## Avoid

These are the anti-targets for this system. The full catalog with causes and detectors is in BANS.md.

Purple, indigo or violet gradients, gradient text, glass blur, neon glow shadows and hard offset shadows. Eyebrow or kicker labels above headings, pill badges above a hero headline, decorative 01/02/03 numbering, fake browser dots, count-up numbers, typewriter headlines, stock hero to logos to features to testimonials to pricing to FAQ to CTA sequences, equal icon-card grids as page structure, fake proof, star rows, placeholder media, lorem ipsum and generic marketing copy. Extra accent hues such as Udemy purple or HelloInterview teal used outside status. More than two type families, system or licensed display faces, weights below 400, uppercase wide tracking, display type over 96px and tracking below -0.04em. Off-scale spacing, radii over 16px on cards, pills with large radii on buttons, borders stacked with shadows, side accent bars on rounded boxes, sketch SVG scenes, striped or grid backgrounds without a real canvas, unthemed browser selection, caret, scrollbars or focus rings, middle dot separators in titles, metadata or footers, colour-only selection or status, grey placeholder media in a canvas, and skeletons standing in for pictures.
