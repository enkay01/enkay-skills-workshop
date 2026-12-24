import { useState } from "react";
import type { AnnotationKind, Severity } from "../../protocol";
import type { DraftState } from "./draft";

export interface ComposerInput {
  note: string;
  kind: AnnotationKind;
  severity: Severity;
}

interface Props {
  draft: DraftState;
  position: { left: number; top: number };
  onSave: (input: ComposerInput) => Promise<void>;
  onCancel: () => void;
}

type Pill = "fix" | "keep" | "blocker";

function pillStyle(pill: Pill): { kind: AnnotationKind; severity: Severity } {
  if (pill === "keep") return { kind: "keep", severity: "minor" };
  if (pill === "blocker") return { kind: "issue", severity: "blocker" };
  return { kind: "issue", severity: "major" };
}

export function Composer({ draft, position, onSave, onCancel }: Props) {
  const [note, setNote] = useState("");
  const [pill, setPill] = useState<Pill>("fix");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { result, file, generationId } = draft;

  const save = async () => {
    if (busy || !note.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const mapped = pillStyle(pill);
      await onSave({ note: note.trim(), kind: mapped.kind, severity: mapped.severity });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setBusy(false);
    }
  };

  const context = result.dom
    ? `${result.dom.selector}${result.dom.text ? ` · "${result.dom.text.slice(0, 46)}"` : ""}`
    : result.pin
      ? `Pin · ${generationId} · ${file.path}`
      : `Region ${Math.round(result.rect.w * 100)}% × ${Math.round(result.rect.h * 100)}% · ${file.path}`;

  return (
    <div
      className="composer"
      style={{ left: position.left, top: position.top }}
      role="dialog"
      aria-label="New annotation"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (!busy) onCancel();
        } else if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
          event.preventDefault();
          void save();
        }
      }}
    >
      <div className="composer-head">
        <span className="composer-title">New comment</span>
        <span className="composer-meta" title={context}>
          {generationId}
        </span>
      </div>
      {result.dom ? (
        <p className="composer-context" title={context}>
          <code>{result.dom.selector}</code>
          {result.dom.tag ? ` ${result.dom.tag}` : ""}
        </p>
      ) : (
        <p className="composer-context" title={context}>
          {result.pin ? "Pin" : `${Math.round(result.rect.w * 100)}% × ${Math.round(result.rect.h * 100)}%`}
          {" · "}
          {file.path}
        </p>
      )}
      <textarea
        autoFocus
        rows={3}
        placeholder="What should change here?"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        aria-label="Annotation note"
      />
      <div className="composer-controls">
        <div className="pills" role="group" aria-label="Comment type">
          {(["fix", "keep", "blocker"] as Pill[]).map((item) => (
            <button
              type="button"
              key={item}
              className={`pill${pill === item ? " active" : ""}${item === "fix" ? " pill-fix" : item === "keep" ? " pill-keep" : " pill-blocker"}`}
              aria-pressed={pill === item}
              onClick={() => setPill(item)}
            >
              {item === "fix" ? "Fix" : item === "keep" ? "Keep" : "Blocker"}
            </button>
          ))}
        </div>
        <div className="composer-actions">
          <button type="button" className="ghost small" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="primary small" onClick={() => void save()} disabled={busy || !note.trim()}>
            {busy ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      <p className="composer-hint">Cmd+Enter to save · Esc to cancel</p>
    </div>
  );
}
