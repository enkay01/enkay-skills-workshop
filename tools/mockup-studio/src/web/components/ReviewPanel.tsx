import { useState, type FormEvent } from "react";
import type {
  Annotation,
  AnnotationKind,
  AnnotationStatus,
  AssetSummary,
  GenerationSummary,
  Review,
  RunFile,
  Severity,
} from "../../protocol";
import type { RegionResult } from "../../viewers/types";
import { api, cropUrl, type ExportResult, type ReviseResult } from "../api";

export interface Draft extends RegionResult {
  generationId: string;
  file: RunFile;
}

interface Props {
  asset: AssetSummary;
  review: Review | null;
  generations: GenerationSummary[];
  draft: Draft | null;
  selectedAnnotationId: string | null;
  onStartReview: () => Promise<void>;
  onReviewUpdated: (review: Review) => void;
  onSelectAnnotation: (annotation: Annotation) => void;
  onAnnotationDeleted: (id: string) => void;
  onClearDraft: () => void;
}

function severityLabel(severity: Severity): string {
  return severity.charAt(0).toUpperCase() + severity.slice(1);
}

export function ReviewPanel({
  asset,
  review,
  generations,
  draft,
  selectedAnnotationId,
  onStartReview,
  onReviewUpdated,
  onSelectAnnotation,
  onAnnotationDeleted,
  onClearDraft,
}: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [reviseResult, setReviseResult] = useState<ReviseResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  if (!review) {
    return (
      <aside className="review-panel">
        <h2>Review</h2>
        <p className="tool-note">Collect annotations across every generation of {asset.assetId}.</p>
        <button type="button" onClick={() => void onStartReview()}>
          Start review
        </button>
      </aside>
    );
  }

  const counts = { open: 0, accepted: 0, rejected: 0 };
  for (const annotation of review.annotations) counts[annotation.status] += 1;

  const updateStatus = async (annotation: Annotation, status: AnnotationStatus) => {
    setBusy(annotation.id);
    setError(null);
    try {
      const claim = generations.find((generation) => generation.addresses.includes(annotation.id));
      const patch =
        status === "accepted"
          ? { status, addressedByGeneration: claim?.generationId ?? annotation.addressedByGeneration ?? null }
          : { status, addressedByGeneration: null };
      await api.updateAnnotation(review.id, annotation.id, patch);
      onReviewUpdated(await api.review(review.id));
      if (status === "rejected" && !annotation.resolutionNote) setEditingId(annotation.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const deleteAnnotation = async (annotation: Annotation) => {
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

  const doExport = async () => {
    setBusy("export");
    setError(null);
    try {
      setExportResult(await api.exportReview(review.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const doRevise = async () => {
    setBusy("revise");
    setError(null);
    try {
      setReviseResult(await api.reviseReview(review.id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(null);
    }
  };

  const copyBrief = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const copyPath = async (path: string) => {
    await navigator.clipboard.writeText(path);
    setCopiedPath(true);
    window.setTimeout(() => setCopiedPath(false), 1400);
  };

  return (
    <aside className="review-panel">
      <div className="review-head">
        <h2>{review.title}</h2>
        <span className="tool-note">{review.id}</span>
      </div>
      <div className="review-counts">
        <span>{counts.open} open</span>
        <span>{counts.accepted} accepted</span>
        <span>{counts.rejected} rejected</span>
      </div>

      {draft && (
        <DraftForm
          key={`${draft.generationId}-${draft.rect.x}-${draft.rect.y}-${draft.rect.w}-${draft.rect.h}`}
          draft={draft}
          reviewId={review.id}
          onSaved={(updated) => {
            onReviewUpdated(updated);
            onClearDraft();
          }}
          onCancel={onClearDraft}
        />
      )}

      {review.annotations.length === 0 ? (
        <p className="tool-note">No annotations yet. Turn on Annotate and drag a region on a generation.</p>
      ) : (
        <div className="annotation-list">
          {[...review.annotations]
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((annotation) => {
              const claim = generations.find((generation) => generation.addresses.includes(annotation.id));
              return (
                <article
                  className={`annotation-card${selectedAnnotationId === annotation.id ? " selected" : ""}`}
                  key={annotation.id}
                >
                  <p className="annotation-note">{annotation.note}</p>
                  <div className="annotation-meta">
                    <span
                      className={`annotation-kind kind-${annotation.kind}${
                        annotation.kind === "issue" ? ` severity-${annotation.severity}` : ""
                      }`}
                    >
                      {annotation.kind === "keep" ? "Keep" : severityLabel(annotation.severity)}
                    </span>
                    <span>{annotation.generationId}</span>
                    <span>{annotation.file}</span>
                    <button type="button" className="ghost small" onClick={() => onSelectAnnotation(annotation)}>
                      Show
                    </button>
                    <select
                      className="plain"
                      value={annotation.status}
                      disabled={busy === annotation.id}
                      onChange={(event) => void updateStatus(annotation, event.target.value as AnnotationStatus)}
                      aria-label="Annotation status"
                    >
                      <option value="open">Open</option>
                      <option value="accepted">Accepted</option>
                      <option value="rejected">Rejected</option>
                    </select>
                  </div>
                  {claim && claim.generationId !== annotation.generationId && (
                    <p className="claim-line">{claim.generationId} was made for this annotation</p>
                  )}
                  {annotation.addressedByGeneration && (
                    <p className="claim-line">Accepted from {annotation.addressedByGeneration}</p>
                  )}
                  {annotation.cropPath && (
                    <img
                      className="annotation-crop"
                      src={cropUrl(review.id, annotation.id, annotation.createdAt)}
                      alt="Annotation crop"
                    />
                  )}
                  {annotation.resolutionNote && <p className="tool-note">Resolution: {annotation.resolutionNote}</p>}
                  <div className="annotation-actions">
                    <button
                      type="button"
                      className="ghost small"
                      onClick={() => setEditingId(editingId === annotation.id ? null : annotation.id)}
                    >
                      {editingId === annotation.id ? "Close edit" : "Edit"}
                    </button>
                    {confirmingId === annotation.id ? (
                      <>
                        <button
                          type="button"
                          className="small danger"
                          disabled={busy === annotation.id}
                          onClick={() => void deleteAnnotation(annotation)}
                        >
                          Confirm delete
                        </button>
                        <button type="button" className="ghost small" onClick={() => setConfirmingId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button type="button" className="ghost small" onClick={() => setConfirmingId(annotation.id)}>
                        Delete
                      </button>
                    )}
                  </div>
                  {editingId === annotation.id && (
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
                </article>
              );
            })}
        </div>
      )}

      <div className="export-box">
        <div className="row-actions">
          <button
            type="button"
            className="primary"
            onClick={() => void doRevise()}
            disabled={busy !== null || counts.open === 0}
          >
            {busy === "revise" ? "Preparing..." : "Prepare next run"}
          </button>
          <button type="button" onClick={() => void doExport()} disabled={busy !== null}>
            {busy === "export" ? "Exporting..." : "Export packet"}
          </button>
        </div>
        <p className="tool-note">
          Prepare next run writes the brief and a manifest template. Export packet writes the review JSON, summary,
          instruction and crops.
        </p>
        {exportResult && (
          <div className="row-actions">
            <span className="tool-note">Packet written, {exportResult.annotationCount} annotations</span>
            <button type="button" className="ghost small" onClick={() => void copyPath(exportResult.dir)}>
              {copiedPath ? "Copied" : "Copy path"}
            </button>
          </div>
        )}
        {reviseResult && (
          <details className="brief-box" open>
            <summary>Next brief for {reviseResult.primary.generationId}</summary>
            <p className="tool-note">{reviseResult.primary.briefPath}</p>
            <pre className="brief">{reviseResult.primary.brief}</pre>
            <button type="button" onClick={() => void copyBrief(reviseResult.primary.brief)}>
              {copied ? "Copied" : "Copy brief"}
            </button>
          </details>
        )}
        {error && <p className="error">{error}</p>}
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
  const [severity, setSeverity] = useState<Severity>(annotation.severity);
  const [kind, setKind] = useState<AnnotationKind>(annotation.kind);
  const [resolutionNote, setResolutionNote] = useState(annotation.resolutionNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.updateAnnotation(reviewId, annotation.id, {
        note,
        severity,
        kind,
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
    <form className="annotation-edit" onSubmit={(event) => void save(event)}>
      <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} aria-label="Annotation note" />
      <label className="field-row">
        Kind
        <select value={kind} onChange={(event) => setKind(event.target.value as AnnotationKind)}>
          <option value="issue">Issue</option>
          <option value="keep">Keep</option>
        </select>
      </label>
      <label className="field-row">
        Severity
        <select value={severity} onChange={(event) => setSeverity(event.target.value as Severity)}>
          <option value="blocker">Blocker</option>
          <option value="major">Major</option>
          <option value="minor">Minor</option>
        </select>
      </label>
      <input
        value={resolutionNote}
        placeholder="Resolution note, used when rejected"
        onChange={(event) => setResolutionNote(event.target.value)}
        aria-label="Resolution note"
      />
      {error && <p className="error">{error}</p>}
      <div className="row-actions">
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Saving..." : "Save changes"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function DraftForm({
  draft,
  reviewId,
  onSaved,
  onCancel,
}: {
  draft: Draft;
  reviewId: string;
  onSaved: (review: Review) => void;
  onCancel: () => void;
}) {
  const [note, setNote] = useState("");
  const [severity, setSeverity] = useState<Severity>("major");
  const [kind, setKind] = useState<AnnotationKind>("issue");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const anchor =
        draft.anchorKind === "2d"
          ? {
              kind: "2d" as const,
              file: draft.file.path,
              rect: draft.rect,
              sourceSize: draft.mediaSize ?? { width: 1, height: 1 },
            }
          : {
              kind: "view" as const,
              file: draft.file.path,
              rect: draft.rect,
              camera: draft.camera,
              canvas: draft.canvas,
            };
      const result = await api.addAnnotation(reviewId, {
        generationId: draft.generationId,
        file: draft.file.path,
        anchor,
        note,
        severity,
        kind,
      });
      if (draft.crop) await api.uploadCrop(reviewId, result.annotation.id, draft.crop);
      onSaved(await api.review(reviewId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="draft-form" onSubmit={(event) => void save(event)}>
      <strong>New annotation</strong>
      <span className="tool-note">
        {draft.generationId}, {draft.file.path}, {Math.round(draft.rect.w * 100)}% x {Math.round(draft.rect.h * 100)}%
      </span>
      <textarea
        autoFocus
        rows={3}
        placeholder="What is wrong in this region?"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <label className="field-row">
        Kind
        <select value={kind} onChange={(event) => setKind(event.target.value as AnnotationKind)}>
          <option value="issue">Issue</option>
          <option value="keep">Keep</option>
        </select>
      </label>
      <label className="field-row">
        Severity
        <select value={severity} onChange={(event) => setSeverity(event.target.value as Severity)}>
          <option value="blocker">Blocker</option>
          <option value="major">Major</option>
          <option value="minor">Minor</option>
        </select>
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row-actions">
        <button type="submit" className="primary" disabled={busy || !note.trim()}>
          {busy ? "Saving..." : "Save annotation"}
        </button>
        <button type="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </form>
  );
}