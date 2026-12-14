import { useEffect, useRef, useState } from "react";
import type { Annotation, AssetSummary, GenerationSummary, Review } from "../../protocol";
import type { ViewerSharedState } from "../../viewers/types";
import { primaryFile } from "../api";
import { CompareView } from "./CompareView";
import { ReviewPanel, type Draft } from "./ReviewPanel";
import { ViewerHost } from "./ViewerHost";

interface Props {
  asset: AssetSummary;
  generationId: string;
  review: Review | null;
  onSelectGeneration: (id: string) => void;
  onStartReview: () => Promise<void>;
  onReviewUpdated: (review: Review) => void;
  onBack: () => void;
}

export function Workspace({ asset, generationId, review, onSelectGeneration, onStartReview, onReviewUpdated, onBack }: Props) {
  const generation =
    asset.generations.find((item) => item.generationId === generationId) ??
    asset.generations[asset.generations.length - 1];
  const [filePath, setFilePath] = useState(() => primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
  const [drawMode, setDrawMode] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [shared, setShared] = useState<ViewerSharedState>({});
  const pendingSelection = useRef<string | null>(null);

  useEffect(() => {
    setFilePath(primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
    setDrawMode(false);
    setDraft(null);
    setSelectedAnnotationId(pendingSelection.current);
    pendingSelection.current = null;
  }, [generation.generationId]);

  const file = generation.files.find((item) => item.path === filePath) ?? primaryFile(generation) ?? generation.files[0];
  if (!file) return null;

  const annotations =
    review?.annotations.filter(
      (annotation) => annotation.generationId === generation.generationId && annotation.file === file.path,
    ) ?? [];
  const compareGenerations = compareIds
    .map((id) => asset.generations.find((item) => item.generationId === id))
    .filter((item): item is GenerationSummary => Boolean(item));

  const toggleCompare = (id: string) => {
    setCompareIds((previous) => {
      const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
      if (compareOpen && next.length < 2) setCompareOpen(false);
      return next;
    });
  };

  const locateAnnotation = (annotation: Annotation) => {
    if (annotation.generationId === generation.generationId) {
      setSelectedAnnotationId(annotation.id);
      return;
    }
    pendingSelection.current = annotation.id;
    onSelectGeneration(annotation.generationId);
  };

  return (
    <div className="workspace">
      <header className="workspace-head">
        <button type="button" className="ghost" onClick={onBack}>
          All assets
        </button>
        <div>
          <h1>{asset.assetId}</h1>
          <span className="tool-note">{asset.assetType}</span>
        </div>
      </header>

      <div className="generation-strip">
        {asset.generations.map((item) => (
          <div
            className={`strip-card${item.generationId === generation.generationId ? " active" : ""}`}
            key={item.generationId}
          >
            <button type="button" className="strip-main" onClick={() => onSelectGeneration(item.generationId)}>
              <strong>{item.generationId}</strong>
              <span>
                Round {item.round}
                {item.parentGeneration ? `, from ${item.parentGeneration}` : ""}
              </span>
              {item.addresses.length > 0 && (
                <span className="claim">
                  answers {item.addresses.length} annotation{item.addresses.length === 1 ? "" : "s"}
                </span>
              )}
            </button>
            <label className="strip-check">
              <input
                type="checkbox"
                checked={compareIds.includes(item.generationId)}
                onChange={() => toggleCompare(item.generationId)}
              />
              compare
            </label>
          </div>
        ))}
        {compareIds.length >= 2 && (
          <button type="button" className="compare-open" onClick={() => setCompareOpen(true)}>
            Compare {compareIds.length}
          </button>
        )}
      </div>

      <div className="workspace-body">
        <section className="viewer-column">
          <div className="viewer-toolbar">
            <div className="file-tabs">
              {generation.files.map((item) => (
                <button
                  type="button"
                  key={item.path}
                  className={item.path === file.path ? "active" : ""}
                  onClick={() => {
                    setFilePath(item.path);
                    setDraft(null);
                    setSelectedAnnotationId(null);
                  }}
                >
                  {item.label ?? item.path}
                </button>
              ))}
            </div>
            <div className="row-actions">
              <button
                type="button"
                className={drawMode ? "active" : ""}
                disabled={!review || compareOpen}
                title={!review ? "Start a review first" : undefined}
                onClick={() => setDrawMode((value) => !value)}
              >
                {drawMode ? "Drawing region" : "Annotate"}
              </button>
            </div>
          </div>

          {compareOpen ? (
            <CompareView
              generations={compareGenerations}
              annotations={review?.annotations ?? []}
              onClose={() => setCompareOpen(false)}
            />
          ) : (
            <ViewerHost
              generation={generation}
              file={file}
              annotations={annotations}
              selectedId={selectedAnnotationId}
              drawMode={drawMode}
              mode="review"
              sharedState={shared}
              onSharedStateChange={setShared}
              onRegionDrawn={(result) => {
                setDraft({ ...result, generationId: generation.generationId, file });
                setDrawMode(false);
              }}
              onSelectAnnotation={(id) => setSelectedAnnotationId(id)}
            />
          )}
          {draft && <p className="draft-hint">Region drawn. Add the note in the review panel.</p>}
        </section>

        <ReviewPanel
          asset={asset}
          review={review}
          generations={asset.generations}
          draft={draft}
          selectedAnnotationId={selectedAnnotationId}
          onStartReview={onStartReview}
          onReviewUpdated={onReviewUpdated}
          onSelectAnnotation={locateAnnotation}
          onAnnotationDeleted={(id) => {
            if (selectedAnnotationId === id) setSelectedAnnotationId(null);
          }}
          onClearDraft={() => setDraft(null)}
        />
      </div>
    </div>
  );
}