# Viewer plugins

The review core owns selection, annotation, compare and export. A viewer plugin owns one way of showing a file.

## Interface

```ts
export interface ViewerPlugin {
  id: string;
  label: string;
  priority?: number;
  matches(input: ViewerInput): boolean;
  capabilities: ViewerCapabilities;
  Component: ComponentType<ViewerProps>;
}

export interface ViewerInput {
  assetType: string;
  mediaType: string;
  file: string;
  files: RunFile[];
}

export interface ViewerCapabilities {
  anchorKind: "2d" | "view";
  sourceCrop?: boolean;
  zoomPan?: boolean;
  sharedCamera?: boolean;
}

export interface ViewerProps {
  generation: GenerationSummary;
  file: RunFile;
  files: RunFile[];
  mode: "review" | "compare" | "read";
  overlay?: ReactNode;
  sharedState?: ViewerSharedState;
  onSharedStateChange?(state: ViewerSharedState): void;
  onMediaSize?(size: MediaSize): void;
  fileUrl(path: string): string;
}

export interface ViewerSharedState {
  [key: string]: unknown;
  camera?: CameraState;
}
```

## Selection

1. If the manifest sets `viewer`, use that plugin id.
2. Otherwise the registry picks the highest-priority plugin whose `matches` returns true.
3. If none match, the file viewer shows metadata and a download link.

## Shared state

Compare mode gives every viewer instance the same shared state object. The 3D viewer stores the camera pose there, so orbiting one generation moves the others. A viewer that ignores the object behaves like a standalone viewer.

## Capture

The core captures the crop, so a viewer does not need capture code:

- A 2D file the server can read is cropped from the source at full resolution.
- Otherwise the core captures the rendered surface: a canvas when the viewer draws one (3D), or the DOM with `html-to-image` for DOM viewers (type specimens, icon sets, image mockups).
- HTML iframes are the known gap. A DOM capture does not include iframe content. Emit a screenshot file next to the HTML and review the screenshot.

The annotation keeps its normalized region even when no crop could be captured. The UI says when that happened.

## Built-in plugins

| Id | Handles | Anchor | Notes |
| --- | --- | --- | --- |
| `model3d` | GLB, GLTF | view | Orbit, shared camera |
| `type` | TTF, OTF, WOFF2 | 2d | Adjustable size and sample text |
| `icons` | Icon sets | 2d | Several sizes |
| `ui` | HTML and images | view | Width presets, sandboxed iframe, open in browser |
| `raster` | PNG, JPEG, WebP, AVIF, GIF, SVG | 2d | Zoom, pan, source crops |
| `file` | Anything else | 2d | Metadata only |

## Adding a plugin

Create one folder under `src/viewers/`, export a `ViewerPlugin`, register it in `registry.ts`, and add a fixture with a test that `matches` selects it. The review core needs no change.