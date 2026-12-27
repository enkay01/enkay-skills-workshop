# Review Gates, Numeric Budgets, and Review-App Contract

Every asset must pass four hard gates. Do not advance an asset if the current gate fails.

## Default numeric budgets

Project files (`STYLE_CONTRACT.md`, `SimConfig.cs`) override these defaults.

| Asset tier | LOD0 tris | LOD1 tris | Max bone weights | Origin |
| --- | --- | --- | --- | --- |
| Mobile crowd character (VAT) | 800 to 2,500 | 400 to 1,200 | 4 per vertex | Bottom-center `(0,0,0)` |
| Hero character | 6,000 to 25,000 | 2,500 to 10,000 | 4 per vertex | Bottom-center `(0,0,0)` |
| Hero prop | 800 to 4,000 | 400 to 1,800 | Rigid / 1 bone | Bottom-center `(0,0,0)` |
| Background prop / kit piece | 100 to 1,200 | 50 to 500 | Static | Grid corner or bottom-center |

## The four gates

### Gate A: Silhouette (or Gauntlet selection)

- **Required renders:** `ba render.contact_sheet` with 4 views (Front, Side, 3/4, Back or Top) in `workbench` clay plus a `1.72 m` reference scale bar (for characters) or target bounding-box wireframe (for props/levels).
- **Pass criteria:**
  - Proportions and silhouette match reference from all 4 angles.
  - Bounding box matches target real-world dimensions within `2%`.
  - For gauntlets: 3 to 4 candidates shown together on one sheet; exactly 1 winner picked before Gate B.

### Gate B: Topology and UVs

- **Required checks in Baku:**
  - `ba lint --include-static` (check non-manifold edges, inverted winding, missing UVs, UV stretch, buried/crossing meshes).
  - `ba render.contact_sheet` with `preset: "wireframe"` and `preset: "workbench"` (flat-shaded or matte clay to expose normal seams and faceted shading).
- **Pass criteria:**
  - Triangle count within tier budget.
  - Zero inverted normals, zero unintended center-line shading seam, zero floating loose vertices.
  - Transforms applied (`scale = 1,1,1`), bottom-center origin, clean non-overlapping UVs.

### Gate C: Rig and Motion (animated assets only)

- **Required checks in Baku:**
  - 7-pose rig stress contact sheet (T-pose, high reach, deep squat, lunge, twist, head tilt, arm cross).
  - `await ba.spatial.clearance({pairs: [...], frame_start, frame_end})` to catch garment/limb intersections and floating/sinking feet (`foot_z` within `5 mm` of `0` during stance).
- **Pass criteria:**
  - Every vertex has `<= 4` normalized bone weights.
  - No collapsed shoulders, candy-wrapper wrists, or severe garment clipping across all 7 stress poses.
  - If the repo provides an automated rig/motion scorer (e.g. `score_disgust.py`), it passes its threshold.

### Gate D: In-Engine Read

- **Required checks:**
  - `await ba.export.glb(...)` succeeds with zero fatal defects and logged final vertex count.
  - If VAT is used, VAT texture width equals the **exported** GLB vertex count.
  - Visual check in target engine/lighting at target play resolution and viewing distance (e.g. `390x844` at `10 m` to `20 m` for mobile).

## Review-app artifact contract (`review-gate.json`)

Because review happens in a dedicated review application (not hardcoded to a specific UI tool), every gate writes a self-contained folder:

```text
<asset_dir>/gates/<gate_id>/
├── review-gate.json
├── sheet_clay.png
├── sheet_wireframe.png     # Gate B+
└── sheet_poses.png         # Gate C
```

Schema for `review-gate.json`:

```json
{
  "asset_id": "luggage-trolley-wanzl400",
  "track": "prop-gauntlet",
  "gate": "A_gauntlet",
  "status": "awaiting_review",
  "style_branch": "flat-cel",
  "physics_branch": "none",
  "candidates": [
    {
      "id": "cand_b",
      "mesh_path": "raw/cand_b.glb",
      "sheets": ["sheet_clay.png", "sheet_wireframe.png"],
      "metrics": {
        "triangles": 1840,
        "vertices": 1120,
        "bounds_m": [0.85, 1.35, 1.0],
        "non_manifold_edges": 0,
        "inverted_normals": 0,
        "max_bone_influences": 0,
        "min_clearance_mm": 0.0
      },
      "checks_passed": true,
      "notes": ""
    }
  ]
}
```

Do not overwrite previous gate folders; keep `A_gauntlet`, `B_topology`, `C_rig_motion`, and `D_in_engine` as separate records so the review app can show history and diffs.
