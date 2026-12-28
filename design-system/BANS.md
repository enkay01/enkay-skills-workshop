# Banned patterns

Every HTML document built under this system is checked against this catalog. IDs match the rules in ~/.agents/skills/ui-workflow/scripts/design_lint.py. Entries marked Manual come from the craft-floor list in ~/.agents/skills/impeccable/reference/craft-floor.md or from this system's own tokens.

Run the linter on every file you write or edit, and pass app stylesheets as well as HTML because an HTML-only run does not follow linked external CSS:

    python3 ~/.agents/skills/ui-workflow/scripts/design_lint.py <file-or-folder>

Exit code 0 is required. Fix findings. If a finding is wrong for the specific file, suppress only that line with ui-workflow-disable-line <ID> (or legacy design-floor-disable-line <ID>) and a reason beside it. Never suppress a whole rule with a config file unless the reason is written in BANS.md.

## Slop markers

| Rule | Banned pattern | Why it reads as generated | Caught by |
| --- | --- | --- | --- |
| S001 | Purple, indigo, violet or fuchsia gradient wash, gradient-clipped headline text, or any gradient text | The dominant model palette and the fastest way to fake emphasis. Emphasis comes from weight or size | Lint S001 for purple gradients and background-clip text; Manual for other gradient text |
| S002 | Default typeface (Inter, Roboto, Arial, system-ui) with no declared self-hosted face, or a system display face such as Impact or Arial Black as the display voice | Category default. A chosen face shows a decision was made | Lint S002 when no @font-face is declared; Manual for system display faces |
| S003 | Eyebrow, kicker, overline, section label or top line above a heading | Template signature. The heading carries its own weight | Lint S003 on class names eyebrow, kicker, overline, section-label, topline; Manual for the same pattern under other names |
| S004 | Emoji or Unicode glyph standing in for an icon system in UI chrome | Icons need one drawn library, one stroke and one weight | Lint S004; Manual for symbol fonts and mixed icon sets |
| S005 | Glass panel, backdrop blur or translucent decoration without a specific job | Frosted glass is the default hero card of generated pages | Lint S005 on backdrop-filter and backdrop-blur; Manual for heavy rgba layering |
| S006 | Zero-offset coloured glow shadow | Decoration, not light. Shadows need a real offset and a soft blur | Lint S006; Manual |
| S007 | Scroll fade-up entrance on five or more sections, or the same entrance on every section | Reads as assembled sections. Author one moment | Lint S007 on fade-up, fade-in, reveal, animate-on-scroll, data-aos, whileInView; Manual |
| S008 | Stock section order: hero, logos, features, testimonials, pricing, FAQ, CTA | Category template order instead of the page's own story | Lint S008 |
| S009 | Invented proof: fake stats, lorem ipsum, star rows, "trusted by N", made-up claims | Breaks trust. Show supplied truth or label illustrative values as synthetic | Lint S009; Manual for claims and statistics |
| S010 | Generic marketing copy: "elevate your", "unlock your potential", "supercharge", "take your X to the next level", "game-changer", "Not X. Y." slogans | Says nothing the page can stand behind | Lint S010; Manual for copy review. Controls name their action; errors name the problem and the recovery |
| S011 | Pill or badge above the hero headline | The template's signature move | Lint S011 for a badge or pill element directly before h1 or h2; Manual |
| S012 | Equal icon-card grid of three or four cards used as the page structure | Cards are the lazy container. Group by proximity and content shape | Lint S012 for tailwind grid-cols-3 or 4 with three or more SVGs and rounded-xl-plus; Manual for the same layout under other classes |
| S013 | Fake browser window dots or traffic lights | Imitates a product shot instead of building the working thing | Lint S013; Manual |
| S014 | Tinted near-black surfaces such as #0B0B0B, #0A0A0A or #111 | Default dark mode tint. The ground is #000 or a named token | Lint S014; Manual for other undecided near-blacks |
| S015 | Decorative 01/02/03 section numbering, including nav numbers that carry no real sequence | Ornament inside a template | Lint S015; Manual |
| S016 | "Get Started" plus "Learn More" hero button pair | Stock CTA pair. Use one primary action named for what it does | Lint S016 when both phrases appear in one file; Manual |
| S017 | Count-up numbers or self-typing headlines | Theatrics that carry no information. Numbers appear as set text | Lint S017; Manual |
| S018 | Placeholder media: pravatar, placehold.co, placekitten, grey boxes standing in for pictures | Not real content. Draw the object in CSS or SVG, or label illustrative values honestly | Lint S018; Manual for other placeholder services or blank media slots |

## Craft floor rules

| Rule | Banned pattern | Why it reads as generated | Caught by |
| --- | --- | --- | --- |
| C001 | Margin, padding, gap or inset px value off the 4px scale, meaning any value of 4 or more that is not a multiple of 4 | Off-grid spacing shows the layout was eyeballed | Lint C001 |
| C002 | Font weight below 400 for UI text | Thin weights fail at small sizes | Lint C002 |
| C003 | Hard offset shadow with zero blur, such as box-shadow 4px 4px 0 | Costume depth, not a depth system. Shadows need offset and soft blur together | Lint C003; Manual |
| C004 | Border and shadow stacked on one element | The ghost card. Declare elevation once: border or shadow | Lint C004 when both appear on one line; Manual for the same element styled on separate lines |
| C005 | Card radius above 24px, or pill radius on cards and large panels. Craft floor keeps card radii at 12 to 16px | Oversized roundness is template styling. Pills belong to small controls | Lint C005 for literal border-radius over 24px or rounded-full on cards; Manual for var values. System rule: .pill may use --radius-pill, cards use --radius-3 or --radius-4 |
| C006 | Uppercase label with wide tracking, letter-spacing 0.1em or more | Dated label chrome. Tracking stops at -0.04em | Lint C006; Manual |

## Manual bans and checks

| Rule | Banned pattern | Why it reads as generated | Caught by |
| --- | --- | --- | --- |
| M01 | A second accent hue, including Udemy purple or HelloInterview teal used for actions | Dilutes the single accent. Teal is a status colour in light callouts only | Manual: scan for colour values outside tokens.css and var(--accent) usages |
| M02 | A bar down one side of a rounded box, made from border-left, inset shadow or a pseudo-element | Template callout card. Use a full tint, full border or leading icon | Manual |
| M03 | Nested cards | Cards inside cards are always wrong. Group with spacing or a section head | Manual |
| M04 | A modal for a task that needs neither interruption nor protected focus | Modal dialog as default container | Manual |
| M05 | Hero-metric template: big number, small label, supporting stats, accent | The default analytics hero, not the page's story | Manual |
| M06 | Sparklines, progress rings and soft-shadowed rounded rectangles standing in for content | Decoration pretending to be data or imagery | Manual |
| M07 | Monospace as costume for "technical", outside code, data, values and timestamps | Type as costume | Manual |
| M08 | Sketch-style SVG scenes, loose-sketch or doodle class names, feTurbulence grain, shaded illustrations in line-art style | Amateur illustration. Geometric vector diagrams and authored SVG icons are allowed | Manual |
| M09 | repeating-linear-gradient stripes or two-axis grid overlays with no real canvas, map, blueprint or measuring tool under them | Background as decoration. Our spacing-scale diagram is allowed because its grid is the subject | Manual |
| M10 | Circle, polygon or radial cutouts approximating a photographic subject | Cheap mask. Use real alpha matte or no cutout | Manual |
| M11 | Light or dark chosen by category rather than reading scene | Our rule: dark is default for pages and heroes, light for long-form tutorials | Manual |
| M12 | Tracking tighter than -0.04em, or display type above 96px | Display text needs air and stays within 6rem | Manual |
| M13 | Body or placeholder text below 4.5:1 contrast, large text or component boundaries below 3:1, or grey secondary text on a coloured surface instead of a tint of that hue | Fails readability and looks assembled. Control borders use --line-control | Manual: compute contrast from rendered pixels or tokens |
| M14 | Browser surfaces left unstyled: default selection, caret, scrollbar, focus ring, underline offset, proportional numerals in tables | The cheapest signal that a page was assembled rather than built | Manual: tokens.css handles selection, caret, scrollbar, focus ring, underline offset; tables use .num for tabular numerals |
| M15 | Motion without a reduced-motion fallback, motion anchored away from its trigger, or one identical entrance on every section | Motion must respond to the user and stop on request | Manual: tokens.css turns animation and transition off under prefers-reduced-motion |
| M16 | Missing states: hover, focus-visible, disabled, loading, error, empty | A page that only works at rest is unfinished | Manual |
| M17 | Body measure outside 65 to 75 characters, or real copy overflowing at any breakpoint | Long lines and clipped text fail the reading scene | Manual: prose uses 36rem, check 1440px and 390px |
| M18 | Narrating obedience to the skill or prompt inside the artifact itself | The page is the build, not a report about the build | Manual |
| M19 | Invented sources, quotes, statistics, names or placeholder media presented as real | Misleads the reader. Use supplied facts or label synthetic values | Manual; partially lint S009 |
| M20 | Middle dot (·) used as a separator in titles, headings, metadata, footers, breadcrumbs, table cells or prose | Reads as generated shorthand. Use a colon, comma or separate elements instead | Manual: grep for the middle dot character U+00B7 in HTML, CSS and Markdown outside this ban entry |
| M21 | Selection, pressed state or status carried by colour alone with no ring, outline, icon or text label | Colour-blind readers lose the state, and light or dark content hides weak tints | Manual: selected rows, swatches, canvas labels and tour targets use aria-pressed or aria-current, an accent ring or a text label; .status pairs its dot with text |
| M22 | Skeletons standing in for pictures, renders or media, or a grey box in place of a real canvas empty state | The skeleton becomes a fake placeholder. Empty and loading states need real copy and a recovery action | Manual: .skeleton-line and .skeleton-control hold text and controls only; canvas empty states use real copy and an action |

## Conflicts between sources and the stricter rule kept

| Conflict | Stricter resolution |
| --- | --- |
| Rune docs put a mono .eyebrow line above the page title. S003 and the craft floor ban eyebrow, kicker and overline labels above headings outright | Eyebrows are banned. Page heads go straight to the title. No component uses an eyebrow class |
| Rune uses radius-2 (8px) on code blocks and panels. Craft floor keeps card radii at 12 to 16px | Cards and code blocks use --radius-3 (12px), large panels --radius-4 (16px), controls --radius-2 (8px), chips --radius-1 (4px) |
| Rune sidebar navigation shows mono numbers 01, 02, 03. S015 and the craft floor ban decorative numbering | Navigation and section heads carry no numbers |
| Rune --fg-3 is white at 40%, which measures 3.66:1 on #000 and fails the 4.5:1 floor for small text | --fg-3 is white at 54%, which measures 6.08:1 on #000. Light --fg-3 is #5c6773 at 5.76:1 on white |
| Figma and Huawei use pill buttons with 9999px radius. C005 and the craft floor keep pills to small controls and cards at 12 to 16px | Buttons use --radius-2 (8px). Only .pill (24px tall tags and status) uses --radius-pill |
| Figma uses 24px radius on some panels. Craft floor keeps card radii at 12 to 16px | Large panels cap at --radius-4 (16px) |
| Udemy sets body copy at weight 300. C002 bans weights below 400 | Minimum weight is 400 everywhere |
| HelloInterview is a light reading page with teal actions. Rune is dark only with one blue accent | Two explicit themes: dark is default, light is opt-in via data-theme="light" for tutorials. Rune blue is the only accent in both. HelloInterview teal and tints survive only as status colours in light callouts |
| Huawei hero uses 72px display at 0 tracking. Craft floor caps display at 96px and tracking at -0.04em | Keep 72/72 and set tracking to -0.03em |
| Rune base tokens.css uses red #ff2a2a as --ink. Rune's own site.css and www tokens override it to blue oklch(0.74 0.14 245) | Blue is used. Red survives only as --danger and syntax keyword |
| Udemy uses a purple accent and HelloInterview uses an orange highlight. S001 bans purple gradients and our palette has one accent | Purple and orange are dropped as accents. Amber appears only as --warn in callouts and pills |
| Figma, Udemy, HelloInterview and Huawei use licensed or bespoke faces. Craft floor caps type at two families | Geist and Geist Mono replace all of them under the SIL Open Font License, self-hosted in fonts/ |
