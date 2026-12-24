import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  Annotation,
  AnnotationKind,
  AnnotationStatus,
  AssetSummary,
  GenerationSummary,
  Review,
  Severity,
} from "../../protocol";
import { api, cropUrl } from "../api";

interface Props {
  asset: AssetSummary;
  review: Review | null;
  generations: GenerationSummary[];
  currentGenerationId: string;
  selectedAnnotationId: string | null;
  numbersById: Record<string, number>;
  submitting: boolean;
  submitError: string | null;
  onReviewUpdated: (review: Review) => void;
  onLocate: (annotation: Annotation) => void;
  onAnnotationDeleted: (id: string) => void;
  onCommitGeneralNote: (note: string) => Promise<void>;
  onSubmit: (pendingGeneralNote?: string) => Promise<void>;
}

function severityLabel(severity: Severity): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

function badgeLabel(annotation: Annotation): string {
  if (annotation.kind === "keep") return "Keep";
  return severityLabel(annotation.severity);
}

export function ReviewPanel({
  asset,
  review,
  generations,
  currentGenerationId,
  selectedAnnotationId,
  numbersById,
  submitting,
  submitError,
  onReviewUpdated,
  onLocate,
  onAnnotationDeleted,
  onCommitGeneralNote,
  onSubmit,
}: Props) {
  const [scope, setScope] = useState<"current" | "all">("all");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [generalNote, setGeneralNote] = useState(review?.generalNote ?? "");
  const [generalSaved, setGeneralSaved] = useState(false);
  const lastSavedRef = useRef(review?.generalNote ?? "");
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = review?.generalNote ?? "";
    lastSavedRef.current = saved;
    setGeneralNote(saved);
  }, [asset.assetId, review?.id]);

  useEffect(() => {
    const saved = review?.generalNote ?? "";
    if (saved !== lastSavedRef.current) {
      lastSavedRef.current = saved;
      setGeneralNote(saved);
    }
  }, [review?.generalNote]);

  useEffect(() => {
    if (!selectedAnnotationId) return;
    const row = listRef.current?.querySelector<HTMLElement>(
      `[data-annotation-row="${selectedAnnotationId}"]`,
    );
    row?.scrollIntoView({ block: "nearest" });
  }, [selectedAnnotationId, scope]);

  const annotations = review?.annotations ?? [];
  const counts = { open: 0, accepted: 0, rejected: 0 };
  for (const annotation of annotations) counts[annotation.status] += 1;
  const currentCount = annotations.filter((annotation) => annotation.generationId === currentGenerationId).length;
  const visible = [...annotations]
    .filter((annotation) => scope === "all" || annotation.generationId === currentGenerationId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));

  const commitGeneral = async () => {
    if (generalNote === lastSavedRef.current) return;
    try {
      await onCommitGeneralNote(generalNote);
      lastSavedRef.current = generalNote;
      setGeneralSaved(true);
      window.setTimeout(() => setGeneralSaved(false), 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const updateStatus = async (annotation: Annotation, status: AnnotationStatus) => {
    if (!review) return;
    const nextStatus = annotation.status === status ? "open" : status;
    setBusy(annotation.id);
    setError(null);
    try {
      const claim = generations.find((generation) => generation.addresses.includes(annotation.id));
      const patch =
        nextStatus === "accepted"
          ? {
              status: nextStatus,
              addressedByGeneration: claim?.generationId ?? annotation.addressedByGeneration ?? null,
              resolutionNote: null,
            }
          : nextStatus === "rejected"
            ? { status: nextStatus, addressedByGeneration: null }
            : { status: nextStatus, addressedByGeneration: null, resolutionNote: null };
      await api.updateAnnotation(review.id, annotation.id, patch);
      onReviewUpdated(await api.review(review.id));
      if (nextStatus === "rejected" && !annotation.resolutionNote) setEditingId(annotation.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const deleteAnnotation = async (annotation: Annotation) => {
    if (!review) return;
    setBusy(annotation.id);
    setError(null);
    try {
      const updated = await api.deleteAnnotation(review.id, annotation.id);
      onReviewUpdated(updated);
      onAnnotationDeleted(annotation.id);
      setConfirmingId(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const submitNow = async () => {
    if (submitting) return;
    setError(null);
    try {
      let pending: string | undefined;
      if (generalNote !== lastSavedRef.current) {
        await onCommitGeneralNote(generalNote);
        lastSavedRef.current = generalNote;
        pending = generalNote;
      }
      await onSubmit(pending);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  const disabledSubmit = submitting || (!generalNote.trim() && counts.open === 0);

  return (
    <aside className="review-panel" aria-label="Review comments">
      <div className="review-head">
        <div className="review-title-wrap">
          <h2>{asset.assetId}</h2>
          <span className="tool-note review-counts">
            <span>{counts.open} open</span>
            {counts.accepted > 0 && <span>{counts.accepted} accepted</span>}
            {counts.rejected > 0 && <span>{counts.rejected} rejected</span>}
          </span>
        </div>
      </div>

      <div className="general-note">
        <textarea
          rows={1}
          value={generalNote}
          placeholder="General note (optional)"
          aria-label="General note for the whole asset"
          onChange={(event) => setGeneralNote(event.target.value)}
          onBlur={() => void commitGeneral()}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
        />
        {generalSaved && <span className="saved-hint">Saved</span>}
      </div>

      <div className="review-filters segmented" role="group" aria-label="Filter comments">
        <button
          type="button"
          className={scope === "current" ? "active" : ""}
          aria-pressed={scope === "current"}
          onClick={() => setScope("current")}
        >
          This generation ({currentCount})
        </button>
        <button
          type="button"
          className={scope === "all" ? "active" : ""}
          aria-pressed={scope === "all"}
          onClick={() => setScope("all")}
        >
          All ({annotations.length})
        </button>
      </div>

      <div className="annotation-list" ref={listRef}>
        {!visible.length ? (
          <p className="tool-note empty-comments">
            {!review
              ? "Click the canvas to drop a numbered pin, or drag a region. Comments save automatically."
              : scope === "current" && annotations.length > 0
                ? "No comments on this generation. Switch to All to see the rest."
                : "No comments yet. Click the canvas to drop a pin or drag a region."}
          </p>
        ) : (
          visible.map((annotation) => {
            const number = numbersById[annotation.id] ?? 1;
            const claim = generations.find((generation) => generation.addresses.includes(annotation.id));
            const selected = selectedAnnotationId === annotation.id;
            return (
              <article
                key={annotation.id}
                data-annotation-row={annotation.id}
                className={`annotation-card status-${annotation.status}${selected ? " selected" : ""}`}
              >
                <button
                  type="button"
                  className="annotation-thumb"
                  onClick={() => onLocate(annotation)}
                  aria-label={`Show annotation ${number}`}
                  title="Show on canvas"
                >
                  {annotation.cropPath && review ? (
                    <img src={cropUrl(review.id, annotation.id, annotation.createdAt)} alt="" loading="lazy" />
                  ) : (
                    <span className="crop-fallback">
                      {annotation.anchor.kind === "dom"
                        ? "DOM"
                        : annotation.anchor.kind === "view"
                          ? "3D"
                          : annotation.anchor.kind === "2d" && annotation.anchor.pin
                            ? "PIN"
                            : "IMG"}
                    </span>
                  )}
                  <span className="annotation-number">{number}</span>
                </button>
                <div className="annotation-main">
                  <p className="annotation-note">{annotation.note || "(no note)"}</p>
                  <div className="annotation-meta">
                    <span
                      className={`annotation-kind kind-${annotation.kind}${
                        annotation.kind === "issue" ? ` severity-${annotation.severity}` : ""
                      }`}
                    >
                      {badgeLabel(annotation)}
                    </span>
                    <span className="mono">{annotation.generationId}</span>
                    {annotation.status !== "open" && (
                      <span className={`status-tag status-${annotation.status}`}>{annotation.status}</span>
                    )}
                  </div>
                  {annotation.anchor.kind === "dom" && (
                    <p className="annotation-selector" title={annotation.anchor.selector}>
                      <code>{annotation.anchor.selector}</code>
                    </p>
                  )}
                  {claim && claim.generationId !== annotation.generationId && annotation.status === "open" && (
                    <p className="claim-line">{claim.generationId} addresses this</p>
                  )}
                  {annotation.addressedByGeneration && (
                    <p className="claim-line">Accepted from {annotation.addressedByGeneration}</p>
                  )}
                  {annotation.resolutionNote && (
                    <p className="claim-line">Resolution: {annotation.resolutionNote}</p>
                  )}
                  <div className="annotation-actions">
                    <button type="button" className="ghost small" onClick={() => onLocate(annotation)}>
                      Show
                    </button>
                    <button
                      type="button"
                      className={`ghost small accept-btn${annotation.status === "accepted" ? " active" : ""}`}
                      aria-label={`Accept annotation ${number}`}
                      aria-pressed={annotation.status === "accepted"}
                      disabled={busy === annotation.id}
                      onClick={() => void updateStatus(annotation, "accepted")}
                      title="Accept"
                    >
                      <CheckIcon />
                    </button>
                    <button
                      type="button"
                      className={`ghost small reject-btn${annotation.status === "rejected" ? " active" : ""}`}
                      aria-label={`Reject annotation ${number}`}
                      aria-pressed={annotation.status === "rejected"}
                      disabled={busy === annotation.id}
                      onClick={() => void updateStatus(annotation, "rejected")}
                      title="Reject"
                    >
                      <XIcon />
                    </button>
                    <button
                      type="button"
                      className="ghost small"
                      onClick={() => setEditingId(editingId === annotation.id ? null : annotation.id)}
                    >
                      {editingId === annotation.id ? "Close" : "Edit"}
                    </button>
                    {confirmingId === annotation.id ? (
                      <>
                        <button
                          type="button"
                          className="small danger"
                          disabled={busy === annotation.id}
                          onClick={() => void deleteAnnotation(annotation)}
                        >
                          Confirm
                        </button>
                        <button type="button" className="ghost small" onClick={() => setConfirmingId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="ghost small"
                        onClick={() => setConfirmingId(annotation.id)}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                  {editingId === annotation.id && review && (
                    <AnnotationEditor
                      annotation={annotation}
                      reviewId={review.id}
                      onSaved={(updated) => {
                        onReviewUpdated(updated);
                        setEditingId(null);
                      }}
                      onCancel={() => setEditingId(null)}
                    />
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="review-footer">
        <button
          type="button"
          className="primary submit-button"
          onClick={() => void submitNow()}
          disabled={disabledSubmit}
        >
          {submitting ? "Sending..." : "Send to agent"}
        </button>
        {(error || submitError) && <p className="error">{error ?? submitError}</p>}
      </div>
    </aside>
  );
}

function AnnotationEditor({
  annotation,
  reviewId,
  onSaved,
  onCancel,
}: {
  annotation: Annotation;
  reviewId: string;
  onSaved: (review: Review) => void;
  onCancel: () => void;
}) {
  const [note, setNote] = useState(annotation.note);
  const [resolutionNote, setResolutionNote] = useState(annotation.resolutionNote ?? "");
  const [pill, setPill] = useState<"fix" | "keep" | "blocker">(
    annotation.kind === "keep" ? "keep" : annotation.severity === "blocker" ? "blocker" : "fix",
  );
  const [pillTouched, setPillTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event?: FormEvent) => {
    event?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const kind: AnnotationKind = pillTouched
        ? pill === "keep"
          ? "keep"
          : "issue"
        : annotation.kind;
      const severity: Severity = pillTouched
        ? pill === "keep"
          ? "minor"
          : pill === "blocker"
            ? "blocker"
            : "major"
        : annotation.severity;
      await api.updateAnnotation(reviewId, annotation.id, {
        note,
        kind,
        severity,
        resolutionNote: resolutionNote.trim() || null,
      });
      onSaved(await api.review(reviewId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="annotation-edit"
      onSubmit={(event) => void save(event)}
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          void save();
        }
        if (event.key === "Escape") onCancel();
      }}
    >
      <textarea
        rows={2}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        aria-label="Annotation note"
        autoFocus
      />
      <div className="pills" role="group" aria-label="Comment type">
        {(["fix", "keep", "blocker"] as const).map((item) => (
          <button
            type="button"
            key={item}
            className={`pill${pill === item ? " active" : ""}${
              item === "fix" ? " pill-fix" : item === "keep" ? " pill-keep" : " pill-blocker"
            }`}
            aria-pressed={pill === item}
            onClick={() => {
              setPill(item);
              setPillTouched(true);
            }}
          >
            {item === "fix" ? "Fix" : item === "keep" ? "Keep" : "Blocker"}
          </button>
        ))}
      </div>
      <input
        value={resolutionNote}
        placeholder="Resolution note (used when rejected)"
        onChange={(event) => setResolutionNote(event.target.value)}
        aria-label="Resolution note"
      />
      {error && <p className="error">{error}</p>}
      <div className="row-actions">
        <button type="submit" className="primary small" disabled={busy}>
          {busy ? "Saving..." : "Save"}
        </button>
        <button type="button" className="small ghost" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 6.2l2.1 2.1 4.9-4.8" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />
    </svg>
  );
}
