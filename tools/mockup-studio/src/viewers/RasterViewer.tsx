import { useEffect, useRef, useState } from "react";
import type { ViewerPlugin, ViewerProps } from "./types";

interface Size {
  width: number;
  height: number;
}

function contain(natural: Size, box: Size): Size {
  if (!natural.width || !natural.height || !box.width || !box.height) return { width: 0, height: 0 };
  const scale = Math.min(box.width / natural.width, box.height / natural.height);
  return { width: natural.width * scale, height: natural.height * scale };
}

export function RasterViewer({ file, overlay, fileUrl, onMediaSize }: ViewerProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size>({ width: 0, height: 0 });
  const [natural, setNatural] = useState<Size>({ width: 0, height: 0 });
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const offsetRef = useRef({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  const apply = (nextScale: number, nextOffset: { x: number; y: number }) => {
    scaleRef.current = nextScale;
    offsetRef.current = nextOffset;
    setScale(nextScale);
    setOffset(nextOffset);
  };

  useEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const handler = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      const current = scaleRef.current;
      const next = Math.min(12, Math.max(1, current * (event.deltaY < 0 ? 1.12 : 1 / 1.12)));
      if (next === current) return;
      const k = next / current;
      const off = offsetRef.current;
      apply(next, { x: px - k * (px - off.x), y: py - k * (py - off.y) });
    };
    element.addEventListener("wheel", handler, { passive: false });
    return () => element.removeEventListener("wheel", handler);
  }, []);

  const fit = contain(natural, box);
  const url = fileUrl(file.path);

  return (
    <div className="raster-viewer">
      <div className="raster-box" ref={boxRef}>
        <div
            className="raster-media"
            style={{
              width: fit.width || 1,
              height: fit.height || 1,
              left: fit.width ? (box.width - fit.width) / 2 : 0,
              top: fit.height ? (box.height - fit.height) / 2 : 0,
              opacity: fit.width ? 1 : 0,
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            }}
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              dragRef.current = { x: event.clientX, y: event.clientY, ox: offsetRef.current.x, oy: offsetRef.current.y };
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current;
              if (!drag) return;
              apply(scaleRef.current, { x: drag.ox + event.clientX - drag.x, y: drag.oy + event.clientY - drag.y });
            }}
            onPointerUp={(event) => {
              dragRef.current = null;
              event.currentTarget.releasePointerCapture(event.pointerId);
            }}
          >
            <img
              src={url}
              alt={file.label ?? file.path}
              draggable={false}
              onLoad={(event) => {
                const size = { width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight };
                setNatural(size);
                onMediaSize?.(size);
              }}
            />
            {overlay}
        </div>
      </div>
      <div className="viewer-tools">
        <button type="button" onClick={() => apply(1, { x: 0, y: 0 })}>
          Fit
        </button>
        <span className="tool-note">{Math.round(scale * 100)}%</span>
        <span className="tool-note">Scroll to zoom, drag to pan</span>
      </div>
    </div>
  );
}

export const rasterPlugin: ViewerPlugin = {
  id: "raster",
  label: "Image",
  priority: 10,
  matches: ({ mediaType }) => mediaType.startsWith("image/"),
  capabilities: { anchorKind: "2d", sourceCrop: true, zoomPan: true },
  Component: RasterViewer,
};