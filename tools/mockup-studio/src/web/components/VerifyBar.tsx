import { useEffect, useState } from "react";
import type { Annotation, GenerationSummary } from "../../protocol";
import { cropUrl, fileUrl, primaryFile } from "../api";

interface Props {
  items: Annotation[];
  index: number;
  onIndex: (index: number) => void;
  generation: GenerationSummary;
  reviewId: string;
  numbersById: Record<string, number>;
  busyId: string | null;
  onAccept: (annotation: Annotation) => Promise<void>;
  onReject: (annotation: Annotation, note: string) => Promise<void>;
}

function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
}

export function VerifyBar({
  items,
  index,
  onIndex,
  generation,
  reviewId,
  numbersById,
  busyId,
  onAccept,
  onReject,
}: Props) {
  const safeIndex = Math.min(Math.max(0, index), items.length - 1);
  const current = items[safeIndex];
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setRejectOpen(false);
    setRejectNote("");
    setLocalError(null);
  }, [current?.id]);

  useEffect(() => {
    if (!current) return;
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "a" && !rejectOpen) {
        event.preventDefault();
        void onAccept(current);
      } else if (event.key.toLowerCase() === "r" && !rejectOpen) {
        event.preventDefault();
        setRejectOpen(true);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        onIndex(Math.min(items.length - 1, safeIndex + 1));
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onIndex(Math.max(0, safeIndex - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, items.length, onAccept, onIndex, rejectOpen, safeIndex]);

  if (!current) return null;
  const busy = busyId === current.id;
  const number = numbersById[current.id] ?? safeIndex + 1;

  const commitReject = async () => {
    setLocalError(null);
    try {
      await onReject(current, rejectNote.trim());
      setRejectOpen(false);
      setRejectNote("");
    } catch (cause) {
      setLocalError(cause instanceof Error ? cause.message : String(cause));
    }
  };

  return (
    <div className="verify-bar" role="region" aria-label="Verify addressed annotations">
      <div className="verify-top">
        <span className="verify-tag">Verify</span>
        <div className="verify-nav">
          <button
            type="button"
            aria-label="Previous addressed item"
            disabled={safeIndex === 0}
            onClick={() => onIndex(safeIndex - 1)}
          >
            <ChevronLeftIcon />
          </button>
          <span className="mono">
            {safeIndex + 1}/{items.length}
          </span>
          <button
            type="button"
            aria-label="Next addressed item"
            disabled={safeIndex >= items.length - 1}
            onClick={() => onIndex(safeIndex + 1)}
          >
            <ChevronRightIcon />
          </button>
        </div>
        <div className="verify-pair">
          <figure className="verify-figure">
            <figcaption>Before</figcaption>
            {current.cropPath ? (
              <img src={cropUrl(reviewId, current.id, current.createdAt)} alt="Before crop" />
            ) : (
              <div className="verify-crop verify-empty">No crop</div>
            )}
          </figure>
          <span className="verify-arrow" aria-hidden="true">
            <ArrowRightIcon />
          </span>
          <figure className="verify-figure">
            <figcaption>After: {generation.generationId}</figcaption>
            <AfterCrop annotation={current} generation={generation} />
          </figure>
        </div>
        <div className="verify-body">
          <p className="verify-note">
            <span className="verify-number">{number}</span>
            {current.note || "(no note)"}
          </p>
          <p className="tool-note verify-meta">
            <span>{current.kind === "keep" ? "Keep" : current.severity}</span>
            <span>{current.generationId}</span>
            <span>
              {current.anchor.kind === "dom"
                ? current.anchor.selector
                : `${Math.round(current.anchor.rect.w * 100)}% × ${Math.round(current.anchor.rect.h * 100)}%`}
            </span>
          </p>
          {rejectOpen && (
            <form
              className="verify-reject"
              onSubmit={(event) => {
                event.preventDefault();
                void commitReject();
              }}
            >
              <input
                autoFocus
                value={rejectNote}
                onChange={(event) => setRejectNote(event.target.value)}
                placeholder="Follow-up note (what is still wrong?)"
                aria-label="Follow-up note"
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault();
                    setRejectOpen(false);
                  }
                }}
              />
              <button type="submit" className="small danger" disabled={busy}>
                Reject
              </button>
              <button type="button" className="small ghost" onClick={() => setRejectOpen(false)}>
                Cancel
              </button>
            </form>
          )}
          {localError && <p className="error">{localError}</p>}
        </div>
        <div className="verify-actions">
          <button
            type="button"
            className="primary small"
            disabled={busy}
            onClick={() => void onAccept(current)}
            title="Accept (A)"
          >
            Accept <kbd>A</kbd>
          </button>
          <button
            type="button"
            className="small"
            disabled={busy}
            onClick={() => setRejectOpen((value) => !value)}
            title="Reject (R)"
          >
            Reject <kbd>R</kbd>
          </button>
        </div>
      </div>
    </div>
  );
}

function AfterCrop({ annotation, generation }: { annotation: Annotation; generation: GenerationSummary }) {
  const anchor = annotation.anchor;
  const file = generation.files.find((item) => item.path === annotation.file) ?? primaryFile(generation);
  if (anchor.kind === "2d" && file && file.mediaType.startsWith("image/")) {
    const width = anchor.sourceSize.width;
    const height = anchor.sourceSize.height;
    return (
      <div
        className="verify-crop verify-after"
        style={{ aspectRatio: `${anchor.rect.w * width} / ${anchor.rect.h * height}` }}
      >
        <img
          src={fileUrl(generation.generationId, file.path)}
          alt={`${generation.generationId} crop`}
          style={{
            width: `${100 / anchor.rect.w}%`,
            height: `${100 / anchor.rect.h}%`,
            left: `${(-anchor.rect.x / anchor.rect.w) * 100}%`,
            top: `${(-anchor.rect.y / anchor.rect.h) * 100}%`,
          }}
        />
      </div>
    );
  }
  if (anchor.kind === "dom") {
    return (
      <div className="verify-crop verify-dom">
        <span className="mono">{anchor.tag}</span>
        <small>{anchor.selector.slice(-30)}</small>
      </div>
    );
  }
  if (file && file.mediaType.startsWith("image/")) {
    return (
      <div className="verify-crop">
        <img src={fileUrl(generation.generationId, file.path)} alt={generation.generationId} className="verify-full" />
      </div>
    );
  }
  return (
    <div className="verify-crop verify-dom">
      <span className="mono">{generation.generationId}</span>
      <small>{file?.path ?? "view"}</small>
    </div>
  );
}

function ChevronLeftIcon() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M7.5 2.5L4 6l3.5 3.5" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 2.5L8 6l-3.5 3.5" />
    </svg>
  );
}

function ArrowRightIcon() {
  return (
    <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 7h10M8.5 3.5L12 7l-3.5 3.5" />
    </svg>
  );
}
