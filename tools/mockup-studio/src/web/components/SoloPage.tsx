import { useEffect, useState } from "react";
import type { Annotation, AssetSummary, GenerationSummary, Review } from "../../protocol";
import type { ViewerSharedState } from "../../viewers/types";
import { primaryFile } from "../api";
import { ReviewPanel, type Draft } from "./ReviewPanel";
import { ViewerHost } from "./ViewerHost";

interface Props {
  asset: AssetSummary;
  generation: GenerationSummary;
  review: Review | null;
  onSelectGeneration: (id: string) => void;
  onStartReview: () => Promise<void>;
  onReviewUpdated: (review: Review) => void;
  onBack: () => void;
}

export function SoloPage({
  asset,
  generation,
  review,
  onSelectGeneration,
  onStartReview,
  onReviewUpdated,
  onBack,
}: Props) {
  const index = asset.generations.findIndex((item) => item.generationId === generation.generationId);
  const previous = asset.generations[(index - 1 + asset.generations.length) % asset.generations.length];
  const next = asset.generations[(index + 1) % asset.generations.length];
  const [filePath, setFilePath] = useState(() => primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
  const [drawMode, setDrawMode] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [shared, setShared] = useState<ViewerSharedState>({});

  useEffect(() => {
    setFilePath(primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
    setDraft(null);
    setDrawMode(false);
    setSelectedAnnotationId(null);
  }, [generation.generationId]);

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      if (["INPUT", "TEXTAREA", "SELECT"].includes(tag) || target?.isContentEditable) return;
      if (event.key === "ArrowLeft") onSelectGeneration(previous.generationId);
      if (event.key === "ArrowRight") onSelectGeneration(next.generationId);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [next.generationId, previous.generationId, onSelectGeneration]);

  const file = generation.files.find((item) => item.path === filePath) ?? primaryFile(generation) ?? generation.files[0];
  if (!file) return null;

  const annotations =
    review?.annotations.filter(
      (annotation) => annotation.generationId === generation.generationId && annotation.file === file.path,
    ) ?? [];

  const annotate = async () => {
    if (!review) await onStartReview();
    setDrawMode((value) => !value);
  };

  return (
    <div className={`solo-page${reviewOpen ? " with-review" : ""}`}>
      <header className="solo-bar">
        <button type="button" className="ghost" onClick={onBack}>
          Back to studio
        </button>
        <h1>{asset.assetId}</h1>
        <span className="tool-note">
          {generation.generationId}, round {generation.round}
        </span>
        <div className="row-actions">
          {generation.files.length > 1 && (
            <div className="file-tabs">
              {generation.files.map((item) => (
                <button
                  type="button"
                  key={item.path}
                  className={`file-tab${item.path === file.path ? " active" : ""}`}
                  aria-pressed={item.path === file.path}
                  title={item.path}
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
          )}
          <button
            type="button"
            className={`primary${drawMode ? " drawing" : ""}`}
            aria-pressed={drawMode}
            onClick={() => void annotate()}
          >
            {drawMode ? "Drawing region" : "Annotate"}
          </button>
          <button
            type="button"
            className={reviewOpen ? "active" : ""}
            aria-pressed={reviewOpen}
            onClick={() => setReviewOpen((value) => !value)}
          >
            Review ({review?.annotations.length ?? 0})
          </button>
        </div>
      </header>

      <section className="solo-stage">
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
            setReviewOpen(true);
          }}
          onSelectAnnotation={(id) => setSelectedAnnotationId(id)}
        />
      </section>

      {reviewOpen && (
        <aside className="solo-review">
          <ReviewPanel
            asset={asset}
            review={review}
            generations={asset.generations}
            draft={draft}
            selectedAnnotationId={selectedAnnotationId}
            onStartReview={onStartReview}
            onReviewUpdated={onReviewUpdated}
            onSelectAnnotation={(annotation: Annotation) => {
              if (annotation.generationId !== generation.generationId) onSelectGeneration(annotation.generationId);
              setSelectedAnnotationId(annotation.id);
            }}
            onAnnotationDeleted={(id) => {
              if (selectedAnnotationId === id) setSelectedAnnotationId(null);
            }}
            onClearDraft={() => setDraft(null)}
          />
        </aside>
      )}

      <div className="solo-switcher" role="group" aria-label="Generation switcher">
        <button type="button" onClick={() => onSelectGeneration(previous.generationId)} aria-label="Previous generation">
          ←
        </button>
        <div>
          <strong>{generation.generationId}</strong>
          <span>
            {index + 1} of {asset.generations.length}
            {generation.parentGeneration ? `, from ${generation.parentGeneration}` : ""}
          </span>
        </div>
        <button type="button" onClick={() => onSelectGeneration(next.generationId)} aria-label="Next generation">
          →
        </button>
      </div>
    </div>
  );
}