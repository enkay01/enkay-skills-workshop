import { useCallback, useEffect, useRef, useState } from "react";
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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 16;

export function RasterViewer({
  file,
  overlay,
  fileUrl,
  sharedState,
  onSharedStateChange,
  onMediaSize,
  spaceHeld,
}: ViewerProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size>({ width: 0, height: 0 });
  const [natural, setNatural] = useState<Size>({ width: 0, height: 0 });
  const [zoomLabel, setZoomLabel] = useState(100);

  const viewRef = useRef({ zoom: 1, tx: 0, ty: 0 });
  const boxRefSize = useRef(box);
  const naturalRef = useRef(natural);
  const fitRef = useRef<Size>({ width: 0, height: 0 });
  const appliedSharedRef = useRef("");
  const suppressSharedRef = useRef(false);
  const panRef = useRef<{ pointerId: number; x: number; y: number; tx: number; ty: number } | null>(null);
  const sharedRef = useRef(sharedState);
  const changeRef = useRef(onSharedStateChange);
  sharedRef.current = sharedState;
  changeRef.current = onSharedStateChange;

  boxRefSize.current = box;
  naturalRef.current = natural;

  const fitFor = useCallback((nat: Size, bx: Size): Size => contain(nat, bx), []);

  const clampView = useCallback((zoom: number, tx: number, ty: number) => {
    const fit = fitRef.current;
    const bx = boxRefSize.current;
    if (!fit.width || !fit.height || !bx.width || !bx.height) return { zoom, tx, ty };
    const left0 = (bx.width - fit.width) / 2;
    const top0 = (bx.height - fit.height) / 2;
    const w = fit.width * zoom;
    const h = fit.height * zoom;
    const minLeft = Math.min(0, bx.width - w);
    const maxLeft = Math.max(0, bx.width - w);
    const minTop = Math.min(0, bx.height - h);
    const maxTop = Math.max(0, bx.height - h);
    const left = clamp(left0 + tx, minLeft, maxLeft);
    const top = clamp(top0 + ty, minTop, maxTop);
    return { zoom, tx: left - left0, ty: top - top0 };
  }, []);

  const applyDom = useCallback((zoom: number, tx: number, ty: number) => {
    const media = mediaRef.current;
    if (media) {
      media.style.transform = `translate(${tx}px, ${ty}px) scale(${zoom})`;
    }
  }, []);

  const emitShared = useCallback((zoom: number, tx: number, ty: number) => {
    const fit = fitRef.current;
    const change = changeRef.current;
    if (!change || !fit.width || !fit.height) return;
    const view = { zoom, tx: tx / fit.width, ty: ty / fit.height };
    const serialized = JSON.stringify(view);
    if (serialized === appliedSharedRef.current) return;
    appliedSharedRef.current = serialized;
    suppressSharedRef.current = true;
    change({ ...(sharedRef.current ?? {}), view });
    queueMicrotask(() => {
      suppressSharedRef.current = false;
    });
  }, []);

  const updateLabel = useCallback((zoom: number) => {
    const fit = fitRef.current;
    const nat = naturalRef.current;
    const fitScale = nat.width ? fit.width / nat.width : 1;
    setZoomLabel(Math.round(zoom * fitScale * 100));
  }, []);

  const commit = useCallback(
    (zoom: number, tx: number, ty: number, share = true) => {
      const next = clampView(clamp(zoom, MIN_ZOOM, MAX_ZOOM), tx, ty);
      viewRef.current = next;
      applyDom(next.zoom, next.tx, next.ty);
      updateLabel(next.zoom);
      if (share) emitShared(next.zoom, next.tx, next.ty);
    },
    [applyDom, clampView, emitShared, updateLabel],
  );

  // Measure the box.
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

  // Recompute fit and keep the view in bounds when the box changes.
  useEffect(() => {
    const fit = fitFor(natural, box);
    fitRef.current = fit;
    const current = viewRef.current;
    commit(current.zoom, current.tx, current.ty, false);
  }, [box, natural, fitFor, commit]);

  // Apply shared view updates coming from another viewer.
  useEffect(() => {
    const view = sharedState?.view;
    if (!view || suppressSharedRef.current) return;
    const serialized = JSON.stringify(view);
    if (serialized === appliedSharedRef.current) return;
    const fit = fitRef.current;
    if (!fit.width || !fit.height) return;
    appliedSharedRef.current = serialized;
    suppressSharedRef.current = true;
    commit(view.zoom, view.tx * fit.width, view.ty * fit.height, false);
    queueMicrotask(() => {
      suppressSharedRef.current = false;
    });
  }, [sharedState?.view, box, natural, commit]);

  // Wheel: pinch or Cmd/Ctrl zooms around the cursor; plain two-finger drag pans.
  useEffect(() => {
    const element = boxRef.current;
    if (!element) return;
    const handler = (event: WheelEvent) => {
      event.preventDefault();
      const rect = element.getBoundingClientRect();
      const px = event.clientX - rect.left;
      const py = event.clientY - rect.top;
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0025));
        const current = viewRef.current;
        const zoom = clamp(current.zoom * factor, MIN_ZOOM, MAX_ZOOM);
        if (zoom === current.zoom) return;
        const bx = boxRefSize.current;
        const fit = fitRef.current;
        const left0 = (bx.width - fit.width) / 2;
        const top0 = (bx.height - fit.height) / 2;
        const u = (px - (left0 + current.tx)) / current.zoom;
        const v = (py - (top0 + current.ty)) / current.zoom;
        const tx = px - left0 - u * zoom;
        const ty = py - top0 - v * zoom;
        commit(zoom, tx, ty);
      } else {
        const current = viewRef.current;
        commit(current.zoom, current.tx - event.deltaX, current.ty - event.deltaY);
      }
    };
    element.addEventListener("wheel", handler, { passive: false });
    return () => element.removeEventListener("wheel", handler);
  }, [commit]);

  const panEnabled = (event: { button: number }) => event.button === 1 || (event.button === 0 && Boolean(spaceHeld));

  const onPointerDownCapture = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!panEnabled(event)) return;
    event.preventDefault();
    event.stopPropagation();
    panRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      tx: viewRef.current.tx,
      ty: viewRef.current.ty,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    const next = clampView(viewRef.current.zoom, pan.tx + event.clientX - pan.x, pan.ty + event.clientY - pan.y);
    viewRef.current = next;
    applyDom(next.zoom, next.tx, next.ty);
  };

  const endPan = (event: React.PointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== event.pointerId) return;
    panRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const current = viewRef.current;
    commit(current.zoom, current.tx, current.ty);
  };

  const fit = fitFor(natural, box);

  return (
    <div className="raster-viewer">
      <div
        className={`raster-box${spaceHeld ? " pan-ready" : ""}${panRef.current ? " panning" : ""}`}
        ref={boxRef}
        onPointerDownCapture={onPointerDownCapture}
        onPointerMove={onPointerMove}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        onAuxClick={(event) => event.preventDefault()}
      >
        <div
          className="raster-media"
          ref={mediaRef}
          style={{
            width: fit.width || 1,
            height: fit.height || 1,
            left: fit.width ? (box.width - fit.width) / 2 : 0,
            top: fit.height ? (box.height - fit.height) / 2 : 0,
            opacity: fit.width ? 1 : 0,
          }}
        >
          <img
            src={fileUrl(file.path)}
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
        <button type="button" onClick={() => commit(1, 0, 0)}>
          Fit
        </button>
        <span className="tool-note mono">{zoomLabel}%</span>
        <span className="tool-note viewer-hint">Space drag or two-finger scroll to pan, pinch or Cmd+wheel to zoom</span>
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
