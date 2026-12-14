import { useState } from "react";
import { RasterViewer } from "./RasterViewer";
import type { ViewerPlugin, ViewerProps } from "./types";

const WIDTHS = [390, 768, 1280];

export function UiViewer(props: ViewerProps) {
  const { file, overlay, fileUrl } = props;
  const [width, setWidth] = useState(768);
  const isHtml = file.mediaType === "text/html" || file.path.endsWith(".html") || file.path.endsWith(".htm");
  if (!isHtml) return <RasterViewer {...props} />;
  const url = fileUrl(file.path);
  return (
    <div className="ui-viewer">
      <div className="ui-controls">
        {WIDTHS.map((value) => (
          <button
            type="button"
            key={value}
            className={value === width ? "active" : ""}
            onClick={() => setWidth(value)}
          >
            {value}px
          </button>
        ))}
        <a className="text-link" href={url} target="_blank" rel="noreferrer">
          Open in browser
        </a>
        <span className="tool-note">HTML preview. Region crops come from the DOM and may miss iframe content.</span>
      </div>
      <div className="ui-stage" style={{ width }}>
        <iframe title={file.path} src={url} sandbox="allow-scripts allow-forms allow-popups" style={{ width, height: "100%" }} />
        {overlay}
      </div>
    </div>
  );
}

export const uiPlugin: ViewerPlugin = {
  id: "ui",
  label: "UI mockup",
  priority: 30,
  matches: ({ assetType, mediaType, file }) =>
    assetType === "ui" && (mediaType === "text/html" || file.endsWith(".html") || file.endsWith(".htm")),
  capabilities: { anchorKind: "view" },
  Component: UiViewer,
};