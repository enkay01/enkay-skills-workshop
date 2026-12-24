# Design direction

Locked on 2026-12-24 from the FigCraft editor app taste canvas in `taste/figcraft-app` (with the Figma editor app measured alongside in `taste/figma-app`). It replaces Harbor and the earlier FigCraft site canvas. See `taste/README.md` for the comparison.

## Feels

Dark studio chrome around a bright canvas: near-black panels, one mint signal, compact rounded fields and quiet Inter labels.

## Values

- Chrome: top bar `#1e1e1e`, panels `#2c2c2c`, fields `#383838`, field hover `#414141`.
- Canvas: `#ffffff` artwork stage, with text `#1e1e1e` and muted `#6f6f6f` inside the light stage.
- Ink: `#f5f5f5` on chrome, soft `#979795`.
- Hairlines: `rgba(255,255,255,.08)` and `rgba(255,255,255,.18)`; light stage hairlines `#e6e6e6`.
- One accent: mint `#00de90`, hover `#00c983`, dark ink `#003629` on mint. It marks the primary action, selection, annotations and active compare/version rings. Never small mint text on white.
- Status red: text `#ff8c82`, fill `#fe5f57` with dark ink.
- Radii: 6px controls and fields, 8px cards, 10px dialogs and menus, 14px floating toolbar/composer. Depth is hairlines on panels. Only floating surfaces get the one shadow `0 12px 28px -10px rgba(0,0,0,.55), 0 0 0 1px rgba(255,255,255,.06)`.

## Type

- Inter for all interface text. Panel titles and the open headline use 600; buttons and tabs are 12px; notes and copy are 12-13px. The open screen headline is 36px/1.08 tracking -0.03em.
- Geist Mono for identifiers, values, counts and metadata at 11px.
- No display face. No uppercase transforms on controls. Fonts are bundled through @fontsource-variable (Inter, Geist Mono), both OFL.

## Components

- Buttons are 32px with 6px radius. Secondary buttons are transparent with a 1px 18% white hairline and fill `#383838` on hover. Primary buttons are mint fill with dark ink text, matching FigCraft's Share button.
- Segmented filters and tabs are flat; the active segment is a `#383838` fill with a 500 weight label, matching Design/Prototype in the app.
- Inputs sit on `#383838` with no border; focus is a 2px mint outline.
- Panels are dark with 8% white hairlines. Comment rows are 8px radius with a 56×40 crop and square number badge. The comment drawer has no shadow.
- The canvas stage stays white. Floating viewer controls sit in a dark 14px-radius pill at the bottom, like the FigCraft tool bar. Selection boxes, pins and the active version ring are mint.
- Motion is 0.16s ease on background, color and border-color only. Respect reduced motion.

## Anti-targets

Light chrome, paper or cream surfaces, blue or purple accents, rounded pill buttons, shadows on panels, more than one accent, small mint text on white, decorative gradients, permanent instruction text, welcome banners and every pattern in [anti-slop.md](anti-slop.md).
