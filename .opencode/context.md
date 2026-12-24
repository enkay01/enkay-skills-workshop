# Context

Mockup Studio lives at tools/mockup-studio. The canvas-first overhaul (M4) is complete. M5 removed the demo acceptance test and re-skinned the studio from app-derived taste.

Taste sources are in taste/: figma-app and figcraft-app canvases, measured from the editors themselves rather than marketing sites. The chosen direction is FigCraft app (dark studio chrome #1e1e1e/#2c2c2c/#383838, white canvas stage, mint #00de90 signal, Inter + Geist Mono). The studio stylesheet and docs/design-direction.md hold those values.

Verification commands: npm run typecheck, npm test, npm run build, npm run ui:check against a running studio with demo fixtures (MOCKUP_DEMO_ROOT selects the fixture root).
