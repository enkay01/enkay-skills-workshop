import type { ViewerPlugin, ViewerProps } from "./types";

const SIZES = [16, 24, 32, 48, 64];

export function IconsViewer({ file, overlay, fileUrl }: ViewerProps) {
  const url = fileUrl(file.path);
  return (
    <div className="icons-viewer">
      <div className="icons-grid">
        {SIZES.map((size) => (
          <div className="icon-cell" key={size}>
            <div className="icon-frame" style={{ width: size, height: size }}>
              <img src={url} width={size} height={size} alt={`${file.path} at ${size}px`} />
            </div>
            <span className="tool-note">{size}px</span>
          </div>
        ))}
      </div>
      {overlay}
    </div>
  );
}

export const iconsPlugin: ViewerPlugin = {
  id: "icons",
  label: "Icon set",
  priority: 45,
  matches: ({ assetType }) => assetType === "icon-set",
  capabilities: { anchorKind: "2d" },
  Component: IconsViewer,
};