import { useEffect, useRef, useState } from "react";
import type { Annotation, AssetSummary, GenerationSummary, Review } from "../../protocol";
import type { ViewerSharedState } from "../../viewers/types";
import { api, fileUrl, previewFile, primaryFile } from "../api";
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
  onGenerationsDeleted: () => Promise<void>;
}

function glyph(assetType: string): string {
  if (assetType === "model3d") return "3D";
  if (assetType === "type") return "Aa";
  if (assetType === "icon-set") return "ICO";
  if (assetType === "ui") return "UI";
  return "FILE";
}

function descendantsOf(generations: GenerationSummary[], id: string): string[] {
  const found: string[] = [];
  const queue = [id];
  while (queue.length) {
    const current = queue.shift()!;
    for (const item of generations) {
      if (item.parentGeneration === current && item.generationId !== id && !found.includes(item.generationId)) {
        found.push(item.generationId);
        queue.push(item.generationId);
      }
    }
  }
  return found;
}

export function Workspace({
  asset,
  generationId,
  review,
  onSelectGeneration,
  onOpenSolo,
  onStartReview,
  onReviewUpdated,
  onGenerationsDeleted,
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
  const [pendingDelete, setPendingDelete] = useState<GenerationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const pendingSelection = useRef<string | null>(null);
  const framesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setFilePath(primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
    setDrawMode(false);
    setDraft(null);
    setSelectedAnnotationId(pendingSelection.current);
    pendingSelection.current = null;
  }, [generation.generationId]);

  // Keep the generation on stage visible in the filmstrip, however long the history.
  useEffect(() => {
    const container = framesRef.current;
    const active = container?.querySelector<HTMLElement>(".frame.active");
    if (!container || !active) return;
    const view = container.getBoundingClientRect();
    const frame = active.getBoundingClientRect();
    if (frame.left < view.left) container.scrollLeft += frame.left - view.left - 16;
    else if (frame.right > view.right) container.scrollLeft += frame.right - view.right + 16;
  }, [generation.generationId, asset.assetId, compareOpen]);

  useEffect(() => {
    if (!pendingDelete) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
        setPendingDelete(null);
        setDeleteError(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingDelete, deleting]);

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

  const pendingDescendants = pendingDelete ? descendantsOf(asset.generations, pendingDelete.generationId) : [];
  const pendingAnnotations = pendingDelete
    ? (review?.annotations.filter((annotation) => annotation.generationId === pendingDelete.generationId).length ?? 0)
    : 0;

  const closeDelete = () => {
    if (deleting) return;
    setPendingDelete(null);
    setDeleteError(null);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError(null);
    const removed = [pendingDelete.generationId, ...pendingDescendants];
    try {
      await api.deleteGeneration(asset.assetId, pendingDelete.generationId, {
        cascade: pendingDescendants.length > 0,
      });
      setCompareIds((previous) => previous.filter((id) => !removed.includes(id)));
      setCompareOpen(false);
      setPendingDelete(null);
      await onGenerationsDeleted();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="workspace">
      <section className="viewer-column">
        <div className="viewer-toolbar">
          <h1 className="stage-title" title={generation.generationId}>
            {generation.generationId}
          </h1>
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
              className={`primary${drawMode ? " drawing" : ""}`}
              aria-pressed={drawMode}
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
          <section className="filmstrip" aria-label="Generations">
            <div className="strip-head">
              <span className="strip-title">Generations</span>
              <span className="strip-count">{asset.generations.length}</span>
            </div>
            <div className="frames" ref={framesRef}>
              {asset.generations.map((item) => {
                const preview = previewFile(item);
                const isImage = Boolean(preview && preview.mediaType.startsWith("image/"));
                return (
                  <div className="frame-wrap" key={item.generationId}>
                    <button
                      type="button"
                      className={`frame${item.generationId === generation.generationId ? " active" : ""}${
                        compareIds.includes(item.generationId) ? " picked" : ""
                      }`}
                      aria-pressed={item.generationId === generation.generationId}
                      aria-current={item.generationId === generation.generationId ? "true" : undefined}
                      title={`Round ${item.round}${item.parentGeneration ? `, from ${item.parentGeneration}` : ""}${
                        item.addresses.length ? `, addresses ${item.addresses.length}` : ""
                      }`}
                      onClick={() =>
                        compareMode ? toggleCompare(item.generationId) : onSelectGeneration(item.generationId)
                      }
                    >
                      {isImage && preview ? (
                        <img src={fileUrl(item.generationId, preview.path)} alt="" />
                      ) : (
                        <span className="frame-glyph">{glyph(item.assetType)}</span>
                      )}
                      <span className="frame-cap">
                        <span className="frame-id">{item.generationId}</span>
                        <span className="frame-from">
                          {item.parentGeneration ? `from ${item.parentGeneration}` : "Root"}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="frame-delete"
                      aria-label={`Delete generation ${item.generationId}`}
                      title="Delete generation"
                      onClick={(event) => {
                        event.stopPropagation();
                        setDeleteError(null);
                        setPendingDelete(item);
                      }}
                    >
                      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
                        <path d="M4 4l8 8M12 4l-8 8" />
                      </svg>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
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

      {pendingDelete && (
        <div className="dialog-backdrop" onClick={closeDelete}>
          <div
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            aria-describedby="delete-dialog-body"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="delete-dialog-title">Delete {pendingDelete.generationId}?</h2>
            <div id="delete-dialog-body" className="dialog-body">
              <p>
                Its run bundle <span className="mono">{`runs/${asset.assetId}/${pendingDelete.generationId}`}</span> is
                removed from disk.
              </p>
              {pendingAnnotations > 0 && (
                <p>
                  {pendingAnnotations} annotation{pendingAnnotations === 1 ? "" : "s"} on this generation and{" "}
                  {pendingAnnotations === 1 ? "its crop" : "their crops"} are removed from the review.
                </p>
              )}
              {pendingDescendants.length > 0 && (
                <p>
                  {pendingDescendants.length} later generation{pendingDescendants.length === 1 ? "" : "s"} built on it
                  will be deleted too: <span className="mono">{pendingDescendants.join(", ")}</span>.
                </p>
              )}
              <p>Exported packets that name this generation are removed with it.</p>
            </div>
            <div className="dialog-actions">
              <button type="button" onClick={closeDelete} disabled={deleting} autoFocus>
                Cancel
              </button>
              <button type="button" className="primary danger-solid" onClick={() => void confirmDelete()} disabled={deleting}>
                {deleting ? "Deleting..." : "Delete generation"}
              </button>
            </div>
            {deleteError && <p className="error">{deleteError}</p>}
          </div>
        </div>
      )}
    </div>
  );
}