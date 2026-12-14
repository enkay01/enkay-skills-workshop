# demo-project

A sample project for the studio and the acceptance check.

`scripts/emit.ts` writes the bundles:

- `lighthouse`: three raster generations with lineage, plus a revision written from a review packet.
- `orbit-cube`: a small glTF cube for the 3D viewer.
- `check-icon`: an SVG icon set.
- `landing-mock`: an HTML UI mockup.

The generated `runs/` folder is not checked in. Recreate it with:

```bash
npm run demo:emit
```

The acceptance check runs the whole loop in a temporary project:

```bash
npm run demo:accept
```

It emits three generations, waits for the studio to discover them, annotates two regions, exports a packet, revises it into a brief, emits a revision, and checks with a masked diff that only the annotated regions changed.