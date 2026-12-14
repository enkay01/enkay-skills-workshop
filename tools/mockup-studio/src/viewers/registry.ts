import { filePlugin } from "./FileViewer";
import { iconsPlugin } from "./IconsViewer";
import { model3dPlugin } from "./ModelViewer";
import { rasterPlugin } from "./RasterViewer";
import { typePlugin } from "./TypeViewer";
import { uiPlugin } from "./UiViewer";
import type { ViewerInput, ViewerPlugin } from "./types";

const plugins: ViewerPlugin[] = [model3dPlugin, typePlugin, iconsPlugin, uiPlugin, rasterPlugin, filePlugin];

export function pickViewer(input: ViewerInput, viewerId?: string): ViewerPlugin {
  if (viewerId) {
    const explicit = plugins.find((plugin) => plugin.id === viewerId);
    if (explicit) return explicit;
  }
  return (
    [...plugins]
      .sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0))
      .find((plugin) => plugin.matches(input)) ?? filePlugin
  );
}

export { plugins };