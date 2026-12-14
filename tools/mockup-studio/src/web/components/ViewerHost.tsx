import { toPng } from "html-to-image";
import { useRef } from "react";
import type { Annotation, GenerationSummary, Rect, RunFile } from "../../protocol";
import { pickViewer } from "../../viewers/registry";
import type { MediaSize, RegionResult, ViewerSharedState } from "../../viewers/types";
import { fileUrl } from "../api";
import { cropToCanvas, canvasToBlob, loadImage } from "../media";
import { AnnotationLayer } from "./AnnotationLayer";

interface Props {
  generation: GenerationSummary;
  file: RunFile;
  annotations: Annotation[];
  selectedId: string | null;
  drawMode: boolean;
  mode: "review" | "compare" | "read";
  sharedState?: ViewerSharedState;
  onSharedStateChange?: (state: ViewerSharedState) => void;
  onRegionDrawn: (result: RegionResult) => void;
  onSelectAnnotation: (id: string) => void;
}

export function ViewerHost({
  generation,
  file,
  annotations,
  selectedId,
  drawMode,
  mode,
  sharedState,
  onSharedStateChange,
  onRegionDrawn,
  onSelectAnnotation,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const mediaSizeRef = useRef<MediaSize | undefined>(undefined);

  const plugin = pickViewer(
    { assetType: generation.assetType, mediaType: file.mediaType, file: file.path, files: generation.files },
    generation.viewer,
  );

  const url = (path: string) => fileUrl(generation.generationId, path);

  async function handleDraw(rect: Rect) {
    const container = containerRef.current;
    const overlay = overlayRef.current;
    const anchorKind = plugin.capabilities.anchorKind;
    let crop: Blob | undefined;

    if (!(anchorKind === "2d" && plugin.capabilities.sourceCrop)) {
      const canvas = container?.querySelector("canvas");
      if (canvas instanceof HTMLCanvasElement) {
        crop = await captureCanvas(canvas, rect);
      } else if (container && overlay) {
        crop = await captureDom(container, overlay, rect);
      }
    }

    const overlayRect = overlay?.getBoundingClientRect();
    onRegionDrawn({
      rect,
      anchorKind,
      crop,
      mediaSize:
        mediaSizeRef.current ??
        (overlayRect ? { width: Math.round(overlayRect.width), height: Math.round(overlayRect.height) } : undefined),
      camera: sharedState?.camera,
      canvas: overlayRect ? { width: Math.round(overlayRect.width), height: Math.round(overlayRect.height) } : undefined,
    });
  }

  const Viewer = plugin.Component;

  return (
    <div className="viewer-host" ref={containerRef}>
      <Viewer
        generation={generation}
        file={file}
        files={generation.files}
        mode={mode}
        sharedState={sharedState}
        onSharedStateChange={onSharedStateChange}
        onMediaSize={(size) => {
          mediaSizeRef.current = size;
        }}
        fileUrl={url}
        overlay={
          <AnnotationLayer
            ref={overlayRef}
            annotations={annotations}
            selectedId={selectedId}
            drawMode={drawMode}
            onDraw={(rect) => void handleDraw(rect)}
            onSelect={onSelectAnnotation}
          />
        }
      />
    </div>
  );
}

async function captureCanvas(canvas: HTMLCanvasElement, rect: Rect): Promise<Blob | undefined> {
  try {
    const image = await loadImage(canvas.toDataURL("image/png"));
    const crop = cropToCanvas(image, image.naturalWidth, image.naturalHeight, rect);
    return (await canvasToBlob(crop)) ?? undefined;
  } catch {
    return undefined;
  }
}

async function captureDom(container: HTMLElement, overlay: HTMLElement, rect: Rect): Promise<Blob | undefined> {
  const previous = overlay.style.visibility;
  overlay.style.visibility = "hidden";
  try {
    const dataUrl = await toPng(container, { pixelRatio: 1, cacheBust: true });
    const image = await loadImage(dataUrl);
    const containerRect = container.getBoundingClientRect();
    const overlayRect = overlay.getBoundingClientRect();
    const scaleX = image.naturalWidth / containerRect.width;
    const scaleY = image.naturalHeight / containerRect.height;
    const mapped: Rect = {
      x: ((overlayRect.left - containerRect.left) / containerRect.width) + (rect.x * overlayRect.width) / containerRect.width,
      y: ((overlayRect.top - containerRect.top) / containerRect.height) + (rect.y * overlayRect.height) / containerRect.height,
      w: (rect.w * overlayRect.width) / containerRect.width,
      h: (rect.h * overlayRect.height) / containerRect.height,
    };
    const crop = cropToCanvas(image, image.naturalWidth, image.naturalHeight, mapped);
    return (await canvasToBlob(crop)) ?? undefined;
  } catch {
    return undefined;
  } finally {
    overlay.style.visibility = previous;
  }
}