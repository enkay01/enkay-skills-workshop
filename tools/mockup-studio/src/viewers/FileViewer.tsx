import type { ViewerPlugin, ViewerProps } from "./types";

export function FileViewer({ file, generation, overlay, fileUrl }: ViewerProps) {
  return (
    <div className="file-viewer">
      <div className="file-panel">
        <h3>{file.label ?? file.path}</h3>
        <dl>
          <dt>Media type</dt>
          <dd>{file.mediaType}</dd>
          <dt>Role</dt>
          <dd>{file.role}</dd>
          <dt>Generation</dt>
          <dd>{generation.generationId}</dd>
        </dl>
        <a className="text-link" href={fileUrl(file.path)} target="_blank" rel="noreferrer">
          Open file
        </a>
        {overlay}
      </div>
    </div>
  );
}

export const filePlugin: ViewerPlugin = {
  id: "file",
  label: "File",
  priority: 0,
  matches: () => true,
  capabilities: { anchorKind: "2d" },
  Component: FileViewer,
};