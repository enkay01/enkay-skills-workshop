# Taste sources

Measured on 2026-12-24 from the two design editors themselves, not their marketing sites.

| Source | Measured direction | Palette | Type | Why not / why yes |
| --- | --- | --- | --- | --- |
| Figma editor app (UI3, official help screenshot of a blank Design file) | Bright precision tool; white panels around a light grey canvas, one blue selection signal, floating white toolbar | #ffffff, #f5f5f5, #1e1e1e, #757575, #4597f7 | Inter 11-13, Geist Mono 11 | Clean, but close to the old light studio and adds a second light-panel language |
| FigCraft app (installed 0.21 macOS app, fleet-console open) | Dark studio chrome around a bright canvas, near-black panels, one mint signal, compact rounded fields | #1e1e1e, #2c2c2c, #383838, #ffffff, #00de90 | Inter 12-13, Geist Mono 11 | Chosen: the dark chrome makes artwork pop and the mint signal is ownable |

Both canvases are kept:
- [taste/figma-app/index.html](figma-app/index.html)
- [taste/figcraft-app/index.html](figcraft-app/index.html) (chosen)

## Chosen values (FigCraft app)

```
--taste-bar:      #1e1e1e   top bar / floating tool surface
--taste-panel:    #2c2c2c   sidebars and chrome
--taste-field:    #383838   fields, active tabs, selected rows
--taste-canvas:   #ffffff   artwork stage
--taste-ink:      #f5f5f5   text
--taste-ink-soft: #979795   labels and metadata
--taste-line:     rgba(255,255,255,.08)
--taste-accent:   #00de90   Share, selected tool, selection
--taste-accent-ink: #003629 ink on mint
```

Controls and fields are radius 6, cards radius 8, floating panels radius 10-14, and hairlines are 1px at 8% white. Inter carries all UI text at 11-13px; Geist Mono carries values, identifiers and metadata at 11px. Transitions are 0.16s ease on background, color and border-color. Mint is used as a fill with dark ink text, never as small text on white.
