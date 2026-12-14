# Design direction

Locked on 2026-12-14 from the `studio-look` review, round 2. The accepted direction is `look-g-harbor`, built through the ui-polish lane of the anti-slop gauntlet, and it is folded into the live studio.

## Structure

A persistent asset rail, one stage, a generation filmstrip and the review inspector. The solo view is the secondary surface. Annotate is the primary action and the only filled control in the stage bar.

## Palette

- Ground `#e1e7ee`, surface `#f6f8fb`, raised surface `#e9eef4`.
- Ink `#121820`, secondary ink `#38434f`.
- Hairlines `#d1d9e2` and `#b5c0cc`.
- One accent, navy `#0d3a5c` with `#0a2f4b` on hover and white text. It marks the primary action, focus, the compare pick and Keep regions.
- Severity: blocker `#a12a1f`, major `#7d4700`, minor `#4b5a6b`. Keep uses the accent.
- Depth is a border, or one soft shadow on a floating element, never both.

## Type

Avenir Next for text and the system mono for identifiers, dimensions and data. Three sizes: 15 for controls and metadata, 16 for body and titles, 20 for the stage subject. Weights 400, 500 and 600. Sentence case throughout.

## Components

Rail rows are 56 pixels with a 7px radius and a light fill for hover and active. Buttons have a 7px radius, a hairline border and a 40px height in bars; the primary action is the only filled control. Cards use a 10px radius on a hairline. Filmstrip frames are plain thumbnails: an ink outline on the current generation, a navy outline on compare picks, and a small delete control on every frame.

## Anti-targets

Dashboard card grids, marketing hero sections, severity chips, raw filesystem paths in the interface, permanent keyboard-instruction text, welcome banners, avatar menus, and every pattern in [anti-slop.md](anti-slop.md).