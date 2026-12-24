# demo-project

A sample project for the studio.

`scripts/emit.ts` writes the bundles:

- `lighthouse`: three raster generations with lineage, plus a revision written from a review packet.
- `orbit-cube`: a small glTF cube for the 3D viewer.
- `check-icon`: an SVG icon set.
- `landing-mock`: an HTML UI mockup.

The generated `runs/` folder is not checked in. Recreate it with:

```bash
npm run demo:emit
```
