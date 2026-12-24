## M4: Overhaul Mockup Studio around canvas-first visual triage | status: completed

### T4.1: Protocol and server handoff | status: completed
- [x] S4.1.1: Add DOM/pin/world anchors, general note, annotation anchor patch
- [x] S4.1.2: Same-origin HTML preview with injected DOM inspector
- [x] S4.1.3: Submit endpoint, multi-brief revise, feedback storage, CLI wait/feedback

### T4.2: Canvas-first interaction | status: completed
- [x] S4.2.1: RasterViewer zoom/pan around cursor, shared state, clamped pan
- [x] S4.2.2: Annotation layer pins, regions, move/resize, numbers, persistent draft
- [x] S4.2.3: Inline composer, default commenting, space/middle pan, whole-asset note
- [x] S4.2.4: UI DOM element picker + screenshot crops; 3D world pins + camera restore

### T4.3: Layout, comparison and handoff UI | status: completed
- [x] S4.3.1: Remove permanent rail/SoloPage, add asset switcher, overview, focus shortcuts
- [x] S4.3.2: Slim filmstrip, hidden preview tabs, context-menu delete
- [x] S4.3.3: Compact review drawer with filters, crops, sticky submit
- [x] S4.3.4: Compare with parent (side-by-side, curtain, onion, readable diff)
- [x] S4.3.5: Verification bar for addressed annotations

### T4.4: Verification | status: completed
- [x] S4.4.1: Update docs and UI check for the new workflow
- [x] S4.4.2: Typecheck, unit tests, acceptance, build and browser check pass

## M5: Remove demo acceptance test and apply app-derived taste | status: completed

### T5.1: Remove demo test | status: completed
- [x] S5.1.1: Delete examples/demo-project/scripts/acceptance.ts and verify.ts
- [x] S5.1.2: Remove demo:accept and demo:verify npm scripts and README/PLAN references

### T5.2: Extract app taste and tokens | status: completed
- [x] S5.2.1: Measure Figma editor app and FigCraft editor app (not sites)
- [x] S5.2.2: Build taste/figma-app and taste/figcraft-app canvases; choose FigCraft app

### T5.3: Apply chosen taste | status: completed
- [x] S5.3.1: Swap studio tokens, type, controls and dark chrome to FigCraft app values
- [x] S5.3.2: Update design-direction, docs and fonts; verify with build, tests and UI check
