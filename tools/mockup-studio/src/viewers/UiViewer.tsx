import { useCallback, useEffect, useRef, useState } from "react";
import { RasterViewer } from "./RasterViewer";
import type { DomMeta, ViewerPlugin, ViewerProps } from "./types";

const WIDTHS = [390, 768, 1280];

interface DocSize {
  width: number;
  height: number;
}

interface InspectorMessage {
  source: "mockup-inspector";
  type: "ready" | "hover" | "metrics" | "picked";
  kind?: "element" | "region";
  info?: (DomMeta & {
    rect: { x: number; y: number; w: number; h: number };
    viewportRect?: { left: number; top: number; width: number; height: number };
  }) | null;
  rect?: { x: number; y: number; w: number; h: number };
  document?: DocSize;
  scroll?: { x: number; y: number };
  crop?: string | null;
}

export function UiViewer(props: ViewerProps) {
  const { file, overlay, fileUrl, interactive, onRegionDrawn } = props;
  const [width, setWidth] = useState(768);
  const isHtml = file.mediaType === "text/html" || file.path.endsWith(".html") || file.path.endsWith(".htm");
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [docSize, setDocSize] = useState<DocSize>({ width: 768, height: 600 });
  const [scroll, setScroll] = useState({ x: 0, y: 0 });
  const [hover, setHover] = useState<DomMeta | null>(null);
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  const onRegionRef = useRef(onRegionDrawn);
  onRegionRef.current = onRegionDrawn;

  const postActive = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage({ source: "mockup-parent", type: "set-active", active: Boolean(interactiveRef.current) }, "*");
    } catch {
      // The frame can be detached while switching files.
    }
  }, []);

  useEffect(() => {
    if (!isHtml) return;
    postActive();
  }, [isHtml, file.path, width, interactive, postActive]);

  useEffect(() => {
    if (!isHtml) return;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const data = event.data as InspectorMessage | null;
      if (!data || data.source !== "mockup-inspector") return;
      if (data.type === "ready") {
        postActive();
        return;
      }
      if (data.type === "metrics") {
        if (data.document) setDocSize(data.document);
        if (data.scroll) setScroll(data.scroll);
        return;
      }
      if (data.type === "hover") {
        setHover(data.info ? stripMeta(data.info) : null);
        return;
      }
      if (data.type === "picked" && data.info) {
        const info = data.info;
        const rect = data.kind === "region" && data.rect ? data.rect : info.rect;
        const safeRect = {
          x: Math.min(1, Math.max(0, rect.x)),
          y: Math.min(1, Math.max(0, rect.y)),
          w: Math.min(1, Math.max(0.004, rect.w)),
          h: Math.min(1, Math.max(0.004, rect.h)),
        };
        safeRect.w = Math.min(safeRect.w, 1 - safeRect.x);
        safeRect.h = Math.min(safeRect.h, 1 - safeRect.y);
        const meta: DomMeta = {
          selector: info.selector || "body",
          tag: info.tag || "body",
          text: info.text,
          viewport: info.viewport,
          document: info.document,
          computed: info.computed,
        };
        const cropUrl = typeof data.crop === "string" && data.crop.startsWith("data:image/") ? data.crop : null;
        void dataUrlToBlob(cropUrl)
          .then((crop) => {
            onRegionRef.current?.({
              anchorKind: "dom",
              rect: safeRect,
              dom: meta,
              crop: crop ?? undefined,
              canvas: info.document
                ? { width: Math.round(info.document.width), height: Math.round(info.document.height) }
                : undefined,
              mediaSize: info.document
                ? { width: Math.round(info.document.width), height: Math.round(info.document.height) }
                : undefined,
            });
          })
          .catch(() => {
            onRegionRef.current?.({
              anchorKind: "dom",
              rect: safeRect,
              dom: meta,
              canvas: info.document
                ? { width: Math.round(info.document.width), height: Math.round(info.document.height) }
                : undefined,
              mediaSize: info.document
                ? { width: Math.round(info.document.width), height: Math.round(info.document.height) }
                : undefined,
            });
          });
        setHover(null);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [isHtml, postActive]);

  if (!isHtml) return <RasterViewer {...props} />;
  const url = fileUrl(file.path);

  return (
    <div className="ui-viewer">
      <div className="ui-controls">
        <div className="segmented" role="group" aria-label="Preview width">
          {WIDTHS.map((value) => (
            <button
              type="button"
              key={value}
              className={value === width ? "active" : ""}
              aria-pressed={value === width}
              onClick={() => setWidth(value)}
            >
              {value}
            </button>
          ))}
        </div>
        <a className="text-link" href={url} target="_blank" rel="noreferrer">
          Open in browser
        </a>
        <span className="tool-note ui-hint">
          {hover ? (
            <>
              <code>{hover.selector}</code>
              {hover.text ? ` · ${hover.text.slice(0, 48)}` : ""}
            </>
          ) : (
            "Click an element to annotate it, or drag a region"
          )}
        </span>
      </div>
      <div className="ui-stage-wrap">
        <div className="ui-stage" style={{ width, height: "100%" }}>
          <iframe
            ref={iframeRef}
            title={file.path}
            src={url}
            sandbox="allow-scripts allow-forms allow-popups"
            style={{ width: "100%", height: "100%" }}
            onLoad={postActive}
          />
          <div className="ui-overlay-viewport">
            <div
              className="ui-overlay-doc"
              style={{
                width: docSize.width,
                height: docSize.height,
                transform: `translate(${-scroll.x}px, ${-scroll.y}px)`,
              }}
            >
              {overlay}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function stripMeta(info: NonNullable<InspectorMessage["info"]>): DomMeta {
  return {
    selector: info.selector,
    tag: info.tag,
    text: info.text,
    viewport: info.viewport,
    document: info.document,
    computed: info.computed,
  };
}

async function dataUrlToBlob(dataUrl: string | null): Promise<Blob | null> {
  if (!dataUrl) return null;
  const response = await fetch(dataUrl);
  return response.blob();
}

export const uiPlugin: ViewerPlugin = {
  id: "ui",
  label: "UI mockup",
  priority: 30,
  matches: ({ assetType, mediaType, file }) =>
    assetType === "ui" && (mediaType === "text/html" || file.endsWith(".html") || file.endsWith(".htm")),
  capabilities: { anchorKind: "dom", domInspect: true },
  Component: UiViewer,
};
