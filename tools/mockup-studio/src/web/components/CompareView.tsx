import { useEffect, useRef, useState } from "react";
import type { Annotation, GenerationSummary } from "../../protocol";
import type { ViewerSharedState } from "../../viewers/types";
import { fileUrl, primaryFile } from "../api";
import { loadImage } from "../media";
import { ViewerHost } from "./ViewerHost";

interface Props {
  generations: GenerationSummary[];
  annotations: Annotation[];
  onClose: () => void;
}

export function CompareView({ generations, annotations, onClose }: Props) {
  const [shared, setShared] = useState<ViewerSharedState>({});
  const [diffOpen, setDiffOpen] = useState(false);
  const [diffA, setDiffA] = useState("");
  const [diffB, setDiffB] = useState("");

  const imageGenerations = generations.filter((generation) => {
    const file = primaryFile(generation);
    return Boolean(file && file.mediaType.startsWith("image/"));
  });
  const pairA = imageGenerations.find((generation) => generation.generationId === diffA) ?? imageGenerations[0];
  const pairB = imageGenerations.find((generation) => generation.generationId === diffB) ?? imageGenerations[1];
  const canDiff = Boolean(pairA && pairB && pairA.generationId !== pairB.generationId);

  return (
    <section className="compare-view">
      <header className="compare-bar">
        <div>
          <strong>Compare</strong>
          <span className="tool-note">Shared camera where the viewer supports it. Marked regions come from the review.</span>
        </div>
        <div className="row-actions">
          {canDiff && (
            <button type="button" onClick={() => setDiffOpen((value) => !value)}>
              {diffOpen ? "Hide diff" : "Show diff"}
            </button>
          )}
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </header>

      {imageGenerations.length > 2 && (
        <div className="diff-picker">
          <label>
            Diff
            <select value={pairA?.generationId ?? ""} onChange={(event) => setDiffA(event.target.value)}>
              {imageGenerations.map((generation) => (
                <option key={generation.generationId} value={generation.generationId}>
                  {generation.generationId}
                </option>
              ))}
            </select>
          </label>
          <label>
            against
            <select value={pairB?.generationId ?? ""} onChange={(event) => setDiffB(event.target.value)}>
              {imageGenerations.map((generation) => (
                <option key={generation.generationId} value={generation.generationId}>
                  {generation.generationId}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className={`compare-grid count-${Math.min(generations.length, 4)}`}>
        {generations.map((generation) => {
          const file = primaryFile(generation);
          if (!file) return null;
          const related = annotations.filter(
            (annotation) =>
              annotation.file === file.path &&
              (annotation.generationId === generation.generationId || generation.addresses.includes(annotation.id)),
          );
          return (
            <article className="compare-pane" key={generation.generationId}>
              <header>
                <strong>{generation.generationId}</strong>
                <span>
                  Round {generation.round}
                  {generation.parentGeneration ? `, from ${generation.parentGeneration}` : ""}
                  {related.length ? `, ${related.length} marked` : ""}
                </span>
              </header>
              <ViewerHost
                generation={generation}
                file={file}
                annotations={related}
                selectedId={null}
                drawMode={false}
                mode="compare"
                sharedState={shared}
                onSharedStateChange={setShared}
                onRegionDrawn={() => undefined}
                onSelectAnnotation={() => undefined}
              />
            </article>
          );
        })}
      </div>

      {diffOpen && canDiff && pairA && pairB && (
        <ImageDiff
          a={fileUrl(pairA.generationId, primaryFile(pairA)!.path)}
          b={fileUrl(pairB.generationId, primaryFile(pairB)!.path)}
        />
      )}
    </section>
  );
}

function ImageDiff({ a, b }: { a: string; b: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    setMessage("Computing diff...");
    Promise.all([loadImage(a), loadImage(b)])
      .then(([left, right]) => {
        if (cancelled || !ref.current) return;
        const width = Math.max(left.naturalWidth, right.naturalWidth);
        const height = Math.max(left.naturalHeight, right.naturalHeight);
        const leftCanvas = document.createElement("canvas");
        leftCanvas.width = width;
        leftCanvas.height = height;
        const rightCanvas = document.createElement("canvas");
        rightCanvas.width = width;
        rightCanvas.height = height;
        const leftContext = leftCanvas.getContext("2d")!;
        const rightContext = rightCanvas.getContext("2d")!;
        leftContext.drawImage(left, 0, 0, width, height);
        rightContext.drawImage(right, 0, 0, width, height);
        const leftData = leftContext.getImageData(0, 0, width, height);
        const rightData = rightContext.getImageData(0, 0, width, height);
        const out = leftContext.createImageData(width, height);
        let changed = 0;
        for (let i = 0; i < leftData.data.length; i += 4) {
          const delta =
            (Math.abs(leftData.data[i] - rightData.data[i]) +
              Math.abs(leftData.data[i + 1] - rightData.data[i + 1]) +
              Math.abs(leftData.data[i + 2] - rightData.data[i + 2])) /
            3;
          if (delta > 8) changed += 1;
          out.data[i] = 255;
          out.data[i + 1] = delta > 8 ? 60 : 244;
          out.data[i + 2] = delta > 8 ? 40 : 242;
          out.data[i + 3] = 255;
        }
        const canvas = ref.current;
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d")!.putImageData(out, 0, 0);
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
    <div className="image-diff">
      <canvas ref={ref} />
      <p className="tool-note">{message}</p>
    </div>
  );
}