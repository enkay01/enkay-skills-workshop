import { useEffect, useRef, useState } from "react";
import type { Annotation, GenerationSummary, Rect, RunFile } from "../../protocol";
import type { RegionResult, ViewerSharedState } from "../../viewers/types";
import { fileUrl, primaryFile } from "../api";
import { loadImage } from "../media";
import { ViewerHost } from "./ViewerHost";

export type CompareVariant = "side" | "curtain" | "onion" | "diff";

interface Props {
  pair: [GenerationSummary, GenerationSummary];
  annotations: Annotation[];
  numbersById: Record<string, number>;
  selectedId: string | null;
  variant: CompareVariant;
  sharedState: ViewerSharedState;
  onSharedStateChange: (state: ViewerSharedState) => void;
  interactiveB: boolean;
  draft?: { rect: Rect; pin?: { x: number; y: number } } | null;
  spaceHeld?: boolean;
  onRegionDrawn: (result: RegionResult, generation: GenerationSummary, file: RunFile) => void;
  onSelectAnnotation: (id: string) => void;
  onGeometryCommit?: (annotation: Annotation, rect: Rect, pin?: { x: number; y: number }) => void;
}

export function CompareStage({
  pair,
  annotations,
  numbersById,
  selectedId,
  variant,
  sharedState,
  onSharedStateChange,
  interactiveB,
  draft,
  spaceHeld,
  onRegionDrawn,
  onSelectAnnotation,
  onGeometryCommit,
}: Props) {
  const [generationA, generationB] = pair;
  const fileA = primaryFile(generationA);
  const fileB = primaryFile(generationB);

  if (variant === "side") {
    return (
      <div className="compare-side">
        {pair.map((generation, index) => {
          const file = primaryFile(generation);
          if (!file) return null;
          const related = annotations.filter(
            (annotation) => annotation.generationId === generation.generationId && annotation.file === file.path,
          );
          const readOnly = index === 0 || !interactiveB;
          return (
            <article className="compare-pane" key={generation.generationId}>
              <header className="pane-head">
                <strong>{generation.generationId}</strong>
                <span>
                  {index === 0 ? "Before" : "After"}
                  {generation.parentGeneration ? ` · from ${generation.parentGeneration}` : ""}
                </span>
              </header>
              <div className="pane-stage">
                <ViewerHost
                  generation={generation}
                  file={file}
                  annotations={related}
                  numbersById={numbersById}
                  selectedId={index === 1 ? selectedId : null}
                  mode="compare"
                  readOnly={readOnly}
                  sharedState={sharedState}
                  onSharedStateChange={onSharedStateChange}
                  spaceHeld={spaceHeld}
                  draft={index === 1 ? draft : null}
                  onRegionDrawn={(result) => onRegionDrawn(result, generation, file)}
                  onSelectAnnotation={index === 0 ? () => undefined : onSelectAnnotation}
                  onGeometryCommit={index === 1 ? onGeometryCommit : undefined}
                />
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  const isImage = (file?: RunFile) => Boolean(file && file.mediaType.startsWith("image/"));
  if (!fileA || !fileB || !isImage(fileA) || !isImage(fileB)) {
    return (
      <div className="compare-empty">
        <p>{variant === "diff" ? "Pixel diff is available for image generations." : "This comparison needs image files."}</p>
      </div>
    );
  }

  if (variant === "diff") {
    return (
      <div className="compare-diff">
        <DiffCanvas
          a={fileUrl(generationA.generationId, fileA.path)}
          b={fileUrl(generationB.generationId, fileB.path)}
          labelA={generationA.generationId}
          labelB={generationB.generationId}
        />
      </div>
    );
  }

  return (
    <OverlayCompare
      variant={variant}
      a={fileUrl(generationA.generationId, fileA.path)}
      b={fileUrl(generationB.generationId, fileB.path)}
      labelA={generationA.generationId}
      labelB={generationB.generationId}
    />
  );
}

function OverlayCompare({
  variant,
  a,
  b,
  labelA,
  labelB,
}: {
  variant: "curtain" | "onion";
  a: string;
  b: string;
  labelA: string;
  labelB: string;
}) {
  const [split, setSplit] = useState(50);
  const [opacity, setOpacity] = useState(50);
  return (
    <div className="compare-overlay-stage">
      <div className="compare-stack">
        <img className="compare-layer" src={a} alt={labelA} draggable={false} />
        <div
          className="compare-layer-wrap"
          style={
            variant === "curtain"
              ? { clipPath: `inset(0 0 0 ${split}%)` }
              : { opacity: opacity / 100 }
          }
        >
          <img className="compare-layer" src={b} alt={labelB} draggable={false} />
        </div>
        {variant === "curtain" && <div className="curtain-line" style={{ left: `${split}%` }} />}
        <span className="compare-tag tag-a">{labelA}</span>
        <span className="compare-tag tag-b">{labelB}</span>
      </div>
      <div className="compare-slider-row">
        <label>
          {variant === "curtain" ? "Curtain" : "Onion skin"}
          <input
            type="range"
            min={0}
            max={100}
            value={variant === "curtain" ? split : opacity}
            onChange={(event) =>
              variant === "curtain"
                ? setSplit(Number(event.target.value))
                : setOpacity(Number(event.target.value))
            }
            aria-label={variant === "curtain" ? "Curtain position" : "Onion skin opacity"}
          />
        </label>
        <span className="tool-note mono">{variant === "curtain" ? split : opacity}%</span>
      </div>
    </div>
  );
}

function DiffCanvas({
  a,
  b,
  labelA,
  labelB,
}: {
  a: string;
  b: string;
  labelA: string;
  labelB: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [message, setMessage] = useState("Computing diff...");

  useEffect(() => {
    let cancelled = false;
    setMessage("Computing diff...");
    Promise.all([loadImage(a), loadImage(b)])
      .then(([left, right]) => {
        if (cancelled || !ref.current) return;
        const width = Math.max(left.naturalWidth, right.naturalWidth);
        const height = Math.max(left.naturalHeight, right.naturalHeight);
        const baseCanvas = document.createElement("canvas");
        baseCanvas.width = width;
        baseCanvas.height = height;
        const leftContext = baseCanvas.getContext("2d")!;
        leftContext.drawImage(left, 0, 0, width, height);
        const rightCanvas = document.createElement("canvas");
        rightCanvas.width = width;
        rightCanvas.height = height;
        const rightContext = rightCanvas.getContext("2d")!;
        rightContext.drawImage(right, 0, 0, width, height);
        const leftData = leftContext.getImageData(0, 0, width, height);
        const rightData = rightContext.getImageData(0, 0, width, height);

        const overlay = document.createElement("canvas");
        overlay.width = width;
        overlay.height = height;
        const overlayContext = overlay.getContext("2d")!;
        const marked = overlayContext.createImageData(width, height);
        let changed = 0;
        for (let i = 0; i < leftData.data.length; i += 4) {
          const delta =
            (Math.abs(leftData.data[i] - rightData.data[i]) +
              Math.abs(leftData.data[i + 1] - rightData.data[i + 1]) +
              Math.abs(leftData.data[i + 2] - rightData.data[i + 2])) /
            3;
          if (delta > 12) {
            changed += 1;
            marked.data[i] = 214;
            marked.data[i + 1] = 48;
            marked.data[i + 2] = 38;
            marked.data[i + 3] = 235;
          }
        }
        overlayContext.putImageData(marked, 0, 0);

        const canvas = ref.current;
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d")!;
        context.clearRect(0, 0, width, height);
        // Keep the before image visible at low contrast so changed blotches sit in context.
        context.globalAlpha = 0.32;
        context.drawImage(baseCanvas, 0, 0);
        context.globalAlpha = 1;
        context.drawImage(overlay, 0, 0);
        setMessage(`${changed.toLocaleString()} pixel${changed === 1 ? "" : "s"} differ`);
      })
      .catch(() => {
        if (!cancelled) setMessage("Could not load the images for a diff");
      });
    return () => {
      cancelled = true;
    };
  }, [a, b]);

  return (
    <div className="diff-view">
      <div className="diff-stack">
        <canvas ref={ref} />
        <span className="compare-tag tag-a">{labelA}</span>
        <span className="compare-tag tag-b">{labelB} changed pixels</span>
      </div>
      <p className="tool-note">{message}</p>
    </div>
  );
}
