import { toPng } from "html-to-image";
import { useCallback, useRef } from "react";
import type { Annotation, GenerationSummary, Rect, RunFile } from "../../protocol";
import { pickViewer } from "../../viewers/registry";
import type { MediaSize, RegionResult, ViewerFocus, ViewerSharedState } from "../../viewers/types";
import { fileUrl } from "../api";
import { cropToCanvas, canvasToBlob, loadImage } from "../media";
import { AnnotationLayer } from "./AnnotationLayer";

interface Props {
  generation: GenerationSummary;
  file: RunFile;
  annotations: Annotation[];
  numbersById?: Record<string, number>;
  selectedId: string | null;
  mode: "review" | "compare" | "read";
  readOnly?: boolean;
  sharedState?: ViewerSharedState;
  onSharedStateChange?: (state: ViewerSharedState) => void;
  onRegionDrawn: (result: RegionResult) => void;
  onSelectAnnotation: (id: string) => void;
  onGeometryCommit?: (annotation: Annotation, rect: Rect, pin?: { x: number; y: number }) => void;
  spaceHeld?: boolean;
  focus?: ViewerFocus;
  draft?: { rect: Rect; pin?: { x: number; y: number } } | null;
}

export function ViewerHost({
  generation,
  file,
  annotations,
  numbersById,
  selectedId,
  mode,
  readOnly,
  sharedState,
  onSharedStateChange,
  onRegionDrawn,
  onSelectAnnotation,
  onGeometryCommit,
  spaceHeld,
  focus,
  draft,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const mediaSizeRef = useRef<MediaSize | undefined>(undefined);

  const plugin = pickViewer(
    { assetType: generation.assetType, mediaType: file.mediaType, file: file.path, files: generation.files },
    generation.viewer,
  );

  const url = useCallback((path: string) => fileUrl(generation.generationId, path), [generation.generationId]);

  const emitRegion = useCallback(
    async (result: RegionResult) => {
      const container = containerRef.current;
      const overlay = overlayRef.current;
      let crop = result.crop;
      const needsCrop = !crop && !result.dom && !(plugin.capabilities.anchorKind === "2d" && plugin.capabilities.sourceCrop);
      if (needsCrop) {
        const canvas = container?.querySelector("canvas");
        if (canvas instanceof HTMLCanvasElement) {
          crop = await captureCanvas(canvas, result.rect);
        } else if (container && overlay && plugin.capabilities.anchorKind !== "dom") {
          crop = await captureDom(container, overlay, result.rect);
        }
      }
      const overlayRect = overlay?.getBoundingClientRect();
      onRegionDrawn({
        ...result,
        crop,
        mediaSize:
          result.mediaSize ??
          mediaSizeRef.current ??
          (overlayRect ? { width: Math.round(overlayRect.width), height: Math.round(overlayRect.height) } : undefined),
        camera: result.camera ?? sharedState?.camera,
        canvas:
          result.canvas ??
          (overlayRect ? { width: Math.round(overlayRect.width), height: Math.round(overlayRect.height) } : undefined),
      });
    },
    [onRegionDrawn, plugin.capabilities.anchorKind, plugin.capabilities.sourceCrop, sharedState?.camera],
  );

  const Viewer = plugin.Component;
  const passThrough = plugin.id === "ui" || plugin.id === "model3d";
  const overlayInteractive = !readOnly && plugin.id !== "ui" && plugin.id !== "model3d";
  const overlayAnnotations = plugin.capabilities.worldPins
    ? annotations.filter((annotation) => !(annotation.anchor.kind === "view" && annotation.anchor.world))
    : annotations;

  return (
    <div className="viewer-host" ref={containerRef}>
      <Viewer
        key={`${generation.generationId}:${file.path}`}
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
        annotations={annotations}
        numbersById={numbersById}
        selectedId={selectedId}
        onSelectAnnotation={onSelectAnnotation}
        onRegionDrawn={(result) => void emitRegion(result)}
        interactive={!readOnly}
        spaceHeld={spaceHeld}
        focus={focus}
        overlay={
          <AnnotationLayer
            ref={overlayRef}
            annotations={overlayAnnotations}
            numbersById={numbersById}
            selectedId={selectedId}
            interactive={overlayInteractive}
            readOnly={readOnly || !overlayInteractive}
            passThrough={passThrough}
            spaceHeld={spaceHeld}
            draft={draft}
            onDraw={(result) =>
              void emitRegion({
                rect: result.rect,
                pin: result.pin,
                anchorKind: result.pin ? "2d" : plugin.capabilities.anchorKind,
              })
            }
            onSelect={onSelectAnnotation}
            onGeometryCommit={onGeometryCommit}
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
