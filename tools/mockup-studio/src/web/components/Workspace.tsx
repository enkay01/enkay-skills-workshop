import { useEffect, useRef, useState } from "react";
import type { Annotation, AssetSummary, GenerationSummary, Review } from "../../protocol";
import type { ViewerSharedState } from "../../viewers/types";
import { fileUrl, previewFile, primaryFile } from "../api";
import { CompareView } from "./CompareView";
import { ReviewPanel, type Draft } from "./ReviewPanel";
import { ViewerHost } from "./ViewerHost";

interface Props {
  asset: AssetSummary;
  generationId: string;
  review: Review | null;
  onSelectGeneration: (id: string) => void;
  onOpenSolo: () => void;
  onStartReview: () => Promise<void>;
  onReviewUpdated: (review: Review) => void;
}

function glyph(assetType: string): string {
  if (assetType === "model3d") return "3D";
  if (assetType === "type") return "Aa";
  if (assetType === "icon-set") return "ICO";
  if (assetType === "ui") return "UI";
  return "FILE";
}

export function Workspace({
  asset,
  generationId,
  review,
  onSelectGeneration,
  onOpenSolo,
  onStartReview,
  onReviewUpdated,
}: Props) {
  const generation =
    asset.generations.find((item) => item.generationId === generationId) ??
    asset.generations[asset.generations.length - 1];
  const [filePath, setFilePath] = useState(() => primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
  const [drawMode, setDrawMode] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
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

  const toggleCompareMode = () => {
    if (compareMode) setCompareOpen(false);
    setCompareMode(!compareMode);
  };

  const annotate = async () => {
    if (!review) await onStartReview();
    setDrawMode((value) => !value);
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
            <button type="button" onClick={onOpenSolo}>
              Solo view
            </button>
            <button
              type="button"
              className={compareMode ? "active" : ""}
              disabled={asset.generations.length < 2}
              onClick={toggleCompareMode}
            >
              Compare
            </button>
            {compareMode && compareIds.length >= 2 && (
              <button type="button" onClick={() => setCompareOpen(true)}>
                Open {compareIds.length}
              </button>
            )}
            <button
              type="button"
              className={drawMode ? "active" : ""}
              disabled={compareOpen}
              onClick={() => void annotate()}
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

        {!compareOpen && (
          <div className="filmstrip" aria-label="Generations">
            {asset.generations.map((item) => {
              const preview = previewFile(item);
              const isImage = Boolean(preview && preview.mediaType.startsWith("image/"));
              return (
                <button
                  type="button"
                  key={item.generationId}
                  className={`frame${item.generationId === generation.generationId ? " active" : ""}${
                    compareIds.includes(item.generationId) ? " picked" : ""
                  }`}
                  title={`Round ${item.round}${item.parentGeneration ? `, from ${item.parentGeneration}` : ""}${
                    item.addresses.length ? `, addresses ${item.addresses.length}` : ""
                  }`}
                  onClick={() => (compareMode ? toggleCompare(item.generationId) : onSelectGeneration(item.generationId))}
                >
                  {isImage && preview ? (
                    <img src={fileUrl(item.generationId, preview.path)} alt="" />
                  ) : (
                    <span className="frame-glyph">{glyph(item.assetType)}</span>
                  )}
                  <span className="frame-id">{item.generationId}</span>
                </button>
              );
            })}
          </div>
        )}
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
  );
}