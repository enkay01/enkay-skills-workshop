import { useEffect, useState } from "react";
import type { ViewerPlugin, ViewerProps } from "./types";

export function TypeViewer({ generation, file, overlay, fileUrl }: ViewerProps) {
  const [size, setSize] = useState(48);
  const [text, setText] = useState("The quick brown fox jumps over the lazy dog");
  const [loaded, setLoaded] = useState(false);
  const family = `specimen-${generation.generationId}-${file.path.replace(/\W+/g, "-")}`;
  const url = fileUrl(file.path);

  useEffect(() => {
    let cancelled = false;
    setLoaded(false);
    const face = new FontFace(family, `url(${url})`);
    face
      .load()
      .then((loadedFace) => {
        if (cancelled) return;
        document.fonts.add(loadedFace);
        setLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setLoaded(false);
      });
    return () => {
      cancelled = true;
    };
  }, [family, url]);

  return (
    <div className="type-viewer">
      <div className="type-controls">
        <label>
          Size
          <input type="range" min={12} max={160} value={size} onChange={(event) => setSize(Number(event.target.value))} />
          <span className="tool-note">{size}px</span>
        </label>
        <label>
          Sample
          <input type="text" value={text} onChange={(event) => setText(event.target.value)} />
        </label>
      </div>
      <div className="type-stage">
        <div
          className="type-specimen"
          style={{ fontFamily: loaded ? family : undefined, fontSize: size, lineHeight: 1.2 }}
        >
          {text}
        </div>
        {overlay}
      </div>
    </div>
  );
}

export const typePlugin: ViewerPlugin = {
  id: "type",
  label: "Type specimen",
  priority: 40,
  matches: ({ assetType, mediaType }) => assetType === "type" || mediaType.startsWith("font/"),
  capabilities: { anchorKind: "2d" },
  Component: TypeViewer,
};