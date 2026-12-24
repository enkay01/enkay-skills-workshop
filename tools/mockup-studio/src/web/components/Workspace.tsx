import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Annotation,
  Anchor,
  AssetSummary,
  GenerationSummary,
  Review,
} from "../../protocol";
import type { RegionResult, ViewerFocus, ViewerSharedState } from "../../viewers/types";
import { api, fileUrl, previewFile, primaryFile, type SubmitResult } from "../api";
import { CompareStage, type CompareVariant } from "./CompareStage";
import { Composer, type ComposerInput } from "./Composer";
import type { DraftState } from "./draft";
import { ReviewPanel } from "./ReviewPanel";
import { VerifyBar } from "./VerifyBar";
import { ViewerHost } from "./ViewerHost";

interface Props {
  asset: AssetSummary;
  generationId: string;
  review: Review | null;
  projectRoot: string;
  ensureReview: (assetId: string) => Promise<Review>;
  onSelectGeneration: (id: string) => void;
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

function isTyping(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  const tag = element.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || element.isContentEditable;
}

function isControl(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null;
  if (!element) return false;
  const tag = element.tagName;
  return tag === "BUTTON" || tag === "A" || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

function buildAnchor(draft: DraftState): Anchor {
  const { result, file } = draft;
  if (result.dom) {
    return {
      kind: "dom",
      file: file.path,
      rect: result.rect,
      selector: result.dom.selector,
      tag: result.dom.tag,
      text: result.dom.text,
      viewport: result.dom.viewport,
      document: result.dom.document,
      computed: result.dom.computed,
    };
  }
  if (result.anchorKind === "view") {
    return {
      kind: "view",
      file: file.path,
      rect: result.rect,
      camera: result.camera,
      world: result.world,
      canvas: result.canvas,
    };
  }
  const size = result.mediaSize ?? { width: Math.round(file.width ?? 1), height: Math.round(file.height ?? 1) };
  return {
    kind: "2d",
    file: file.path,
    rect: result.rect,
    sourceSize: { width: Math.max(1, Math.round(size.width || 1)), height: Math.max(1, Math.round(size.height || 1)) },
    ...(result.pin ? { pin: result.pin } : {}),
  };
}

interface ContextMenuState {
  x: number;
  y: number;
  generation: GenerationSummary;
}

export function Workspace({
  asset,
  generationId,
  review,
  projectRoot,
  ensureReview,
  onSelectGeneration,
  onReviewUpdated,
  onGenerationsDeleted,
}: Props) {
  const generation =
    asset.generations.find((item) => item.generationId === generationId) ??
    asset.generations[asset.generations.length - 1];

  const [filePath, setFilePath] = useState(() => primaryFile(generation)?.path ?? generation.files[0]?.path ?? "");
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(() => (typeof window === "undefined" ? true : window.innerWidth > 900));
  const [focusMode, setFocusMode] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const [shared, setShared] = useState<ViewerSharedState>({});
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareIds, setCompareIds] = useState<[string, string] | null>(null);
  const [compareVariant, setCompareVariant] = useState<CompareVariant>("side");
  const [pendingDelete, setPendingDelete] = useState<GenerationSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [menu, setMenu] = useState<ContextMenuState | null>(null);
  const [composerPos, setComposerPos] = useState<{ left: number; top: number } | null>(null);
  const [focusCamera, setFocusCamera] = useState<ViewerFocus | undefined>(undefined);
  const [verifyIndex, setVerifyIndex] = useState(0);
  const [verifyBusy, setVerifyBusy] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingSelection = useRef<string | null>(null);
  const pendingFile = useRef<string | null>(null);
  const framesRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);

  const displayFiles = useMemo(() => {
    const withoutPreview = generation.files.filter((item) => item.role !== "preview");
    return withoutPreview.length ? withoutPreview : generation.files;
  }, [generation]);

  useEffect(() => {
    const nextFile =
      pendingFile.current && generation.files.some((item) => item.path === pendingFile.current)
        ? pendingFile.current
        : primaryFile(generation)?.path ?? displayFiles[0]?.path ?? "";
    pendingFile.current = null;
    setFilePath(nextFile);
    setDraft(null);
    setSelectedAnnotationId(pendingSelection.current);
    pendingSelection.current = null;
    setCompareOpen(false);
    setCompareIds(null);
    setVerifyIndex(0);
    setFocusCamera(undefined);
    setSpaceHeld(false);
    setShared({});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [generation.generationId]);

  const file =
    displayFiles.find((item) => item.path === filePath) ?? primaryFile(generation) ?? displayFiles[0];
  if (!file) return null;

  const numbersById = useMemo(() => {
    const map: Record<string, number> = {};
    const sorted = [...(review?.annotations ?? [])].sort(
      (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
    );
    sorted.forEach((annotation, index) => {
      map[annotation.id] = index + 1;
    });
    return map;
  }, [review?.annotations]);

  const annotations =
    review?.annotations.filter(
      (annotation) => annotation.generationId === generation.generationId && annotation.file === file.path,
    ) ?? [];

  const parent = generation.parentGeneration
    ? asset.generations.find((item) => item.generationId === generation.parentGeneration)
    : undefined;
  const pair: [GenerationSummary, GenerationSummary] | null =
    compareOpen && compareIds
      ? (() => {
          const a = asset.generations.find((item) => item.generationId === compareIds[0]);
          const b = asset.generations.find((item) => item.generationId === compareIds[1]);
          return a && b ? [a, b] : null;
        })()
      : null;

  const claimedOpen = useMemo(
    () =>
      (review?.annotations ?? []).filter(
        (annotation) => generation.addresses.includes(annotation.id) && annotation.status === "open",
      ),
    [review?.annotations, generation.addresses],
  );

  const drawerVisible = drawerOpen && !focusMode;

  const toggleDrawer = useCallback(() => {
    if (focusMode) {
      setFocusMode(false);
      setDrawerOpen(true);
    } else {
      setDrawerOpen((value) => !value);
    }
  }, [focusMode]);

  const toggleFocus = useCallback(() => {
    setFocusMode((value) => !value);
  }, []);

  // Keyboard: F toggles focus, Tab toggles comments when nothing else has focus, Space pans.
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key.toLowerCase() === "f") {
        event.preventDefault();
        toggleFocus();
        return;
      }
      if (event.key === "Tab" && event.target === document.body) {
        event.preventDefault();
        toggleDrawer();
        return;
      }
      if (event.code === "Space" && !isControl(event.target)) {
        event.preventDefault();
        setSpaceHeld(true);
      }
    };
    const up = (event: KeyboardEvent) => {
      if (event.code === "Space") setSpaceHeld(false);
    };
    const blur = () => setSpaceHeld(false);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
    };
  }, [toggleDrawer, toggleFocus]);

  // Keep the active generation frame in view in the slim version bar.
  useEffect(() => {
    const container = framesRef.current;
    const active = container?.querySelector<HTMLElement>(".frame.active");
    if (!container || !active) return;
    const view = container.getBoundingClientRect();
    const frame = active.getBoundingClientRect();
    if (frame.left < view.left) container.scrollLeft += frame.left - view.left - 16;
    else if (frame.right > view.right) container.scrollLeft += frame.right - view.right + 16;
  }, [generation.generationId, asset.assetId, compareOpen]);

  // Position the composer next to the visible draft.
  useEffect(() => {
    if (!draft) {
      setComposerPos(null);
      return;
    }
    let frame = 0;
    let attempts = 0;
    const measure = () => {
      const stage = stageRef.current;
      const element = stage?.querySelector<HTMLElement>(".ann-draft.persisted, .ann-pin-draft");
      if (!stage || !element) {
        if (attempts++ < 60) frame = requestAnimationFrame(measure);
        return;
      }
      const sr = stage.getBoundingClientRect();
      const r = element.getBoundingClientRect();
      const width = 300;
      const height = 232;
      let left = r.right - sr.left + 12;
      if (left + width > sr.width - 12) left = r.left - sr.left - width - 12;
      if (left < 12) left = Math.max(12, Math.min(Math.max(12, sr.width - width - 12), r.left - sr.left));
      let top = r.top - sr.top;
      top = Math.max(12, Math.min(top, Math.max(12, sr.height - height - 12)));
      setComposerPos({ left, top });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
    };
  }, [draft, shared, compareVariant, drawerVisible, focusMode]);

  // Dismiss the context menu.
  useEffect(() => {
    if (!menu) return;
    const close = (event: Event) => {
      if (event.type === "pointerdown" && (event.target as HTMLElement)?.closest(".context-menu")) return;
      setMenu(null);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenu(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", close);
    };
  }, [menu]);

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

  const handleRegionDrawn = useCallback(
    (result: RegionResult, targetGeneration: GenerationSummary = generation, targetFile = file) => {
      setDraft({ result, generationId: targetGeneration.generationId, file: targetFile });
      setSelectedAnnotationId(null);
      setError(null);
    },
    [generation, file],
  );

  const saveDraft = useCallback(
    async (input: ComposerInput) => {
      if (!draft) return;
      const targetReview = review ?? (await ensureReview(asset.assetId));
      const anchor = buildAnchor(draft);
      const result = await api.addAnnotation(targetReview.id, {
        generationId: draft.generationId,
        file: draft.file.path,
        anchor,
        note: input.note,
        severity: input.severity,
        kind: input.kind,
      });
      if (draft.result.crop) {
        await api.uploadCrop(targetReview.id, result.annotation.id, draft.result.crop);
      }
      const updated = await api.review(targetReview.id);
      onReviewUpdated(updated);
      setDraft(null);
      setSelectedAnnotationId(result.annotation.id);
      setDrawerOpen(true);
    },
    [asset.assetId, draft, ensureReview, onReviewUpdated, review],
  );

  const handleGeometryCommit = useCallback(
    async (annotation: Annotation, rect: Annotation["anchor"]["rect"], pin?: { x: number; y: number }) => {
      if (!review) return;
      const anchor: Anchor =
        annotation.anchor.kind === "2d"
          ? { ...annotation.anchor, rect, ...(pin ? { pin } : annotation.anchor.pin ? { pin: annotation.anchor.pin } : {}) }
          : { ...annotation.anchor, rect };
      setError(null);
      try {
        await api.updateAnnotation(review.id, annotation.id, { anchor });
        onReviewUpdated(await api.review(review.id));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      }
    },
    [review, onReviewUpdated],
  );

  const commitGeneralNote = useCallback(
    async (note: string) => {
      const targetReview = review ?? (await ensureReview(asset.assetId));
      const updated = await api.updateReview(targetReview.id, { generalNote: note });
      onReviewUpdated(updated);
    },
    [asset.assetId, ensureReview, onReviewUpdated, review],
  );

  const submit = useCallback(
    async (pendingGeneralNote?: string) => {
      setSubmitting(true);
      setSubmitError(null);
      try {
        const targetReview = review ?? (await ensureReview(asset.assetId));
        if (pendingGeneralNote !== undefined) {
          const updated = await api.updateReview(targetReview.id, { generalNote: pendingGeneralNote });
          onReviewUpdated(updated);
        }
        const result = await api.submitReview(targetReview.id);
        setSubmitResult(result);
        setCopiedPrompt(false);
        setCopiedPath(false);
        onReviewUpdated(await api.review(targetReview.id));
      } catch (cause) {
        setSubmitError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setSubmitting(false);
      }
    },
    [asset.assetId, ensureReview, onReviewUpdated, review],
  );

  const acceptVerify = useCallback(
    async (annotation: Annotation) => {
      if (!review) return;
      setVerifyBusy(annotation.id);
      setError(null);
      try {
        await api.updateAnnotation(review.id, annotation.id, {
          status: "accepted",
          addressedByGeneration: generation.generationId,
          resolutionNote: null,
        });
        onReviewUpdated(await api.review(review.id));
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        setVerifyBusy(null);
      }
    },
    [generation.generationId, onReviewUpdated, review],
  );

  const rejectVerify = useCallback(
    async (annotation: Annotation, note: string) => {
      if (!review) return;
      setVerifyBusy(annotation.id);
      setError(null);
      try {
        await api.updateAnnotation(review.id, annotation.id, {
          status: "rejected",
          addressedByGeneration: null,
          resolutionNote: note || null,
        });
        onReviewUpdated(await api.review(review.id));
      } finally {
        setVerifyBusy(null);
      }
    },
    [onReviewUpdated, review],
  );

  const locateAnnotation = useCallback(
    (annotation: Annotation) => {
      setDrawerOpen(true);
      setFocusMode(false);
      setCompareOpen(false);
      setSelectedAnnotationId(annotation.id);
      if (annotation.generationId !== generation.generationId) {
        pendingSelection.current = annotation.id;
        pendingFile.current = annotation.file;
        onSelectGeneration(annotation.generationId);
        return;
      }
      if (annotation.file !== file.path) {
        setDraft(null);
        setFilePath(annotation.file);
      }
      if (annotation.anchor.kind === "view" && (annotation.anchor.camera || annotation.anchor.world)) {
        setFocusCamera({
          nonce: Date.now(),
          camera: annotation.anchor.camera,
          world: annotation.anchor.world,
        });
      }
    },
    [file.path, generation.generationId, onSelectGeneration],
  );

  const toggleCompare = () => {
    if (compareOpen) {
      setCompareOpen(false);
      setCompareIds(null);
      return;
    }
    if (!parent) return;
    setCompareIds([parent.generationId, generation.generationId]);
    setCompareOpen(true);
    setCompareVariant("side");
    setShared({});
    setDraft(null);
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
      if (compareIds) {
        const next = compareIds.filter((id) => !removed.includes(id)) as string[];
        if (next.length === 2) setCompareIds([next[0], next[1]]);
        else {
          setCompareOpen(false);
          setCompareIds(null);
        }
      }
      setPendingDelete(null);
      await onGenerationsDeleted();
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setDeleting(false);
    }
  };

  const openMoreMenu = () => {
    const rect = moreRef.current?.getBoundingClientRect();
    setMenu({
      x: rect ? rect.right - 200 : window.innerWidth - 220,
      y: rect ? rect.bottom + 6 : 90,
      generation,
    });
  };

  const draftPreview =
    draft && draft.generationId === generation.generationId && draft.file.path === file.path
      ? draft.result.pin
        ? { rect: draft.result.rect, pin: draft.result.pin }
        : { rect: draft.result.rect }
      : null;

  const compareB = pair?.[1];
  const compareBFile = compareB ? primaryFile(compareB) : undefined;
  const compareDraft =
    draft && compareB && compareBFile && draft.generationId === compareB.generationId && draft.file.path === compareBFile.path
      ? draft.result.pin
        ? { rect: draft.result.rect, pin: draft.result.pin }
        : { rect: draft.result.rect }
      : null;

  const openCount = review ? review.annotations.filter((annotation) => annotation.status === "open").length : 0;

  return (
    <div
      className={`workspace${drawerVisible ? "" : " no-drawer"}${focusMode ? " focus" : ""}`}
    >
      <section className="viewer-column">
        <div className="viewer-toolbar">
          <h1 className="stage-title" title={generation.generationId}>
            {generation.generationId}
          </h1>
          {!compareOpen && (
            <div className="file-tabs">
              {displayFiles.length > 1 &&
                displayFiles.map((item) => (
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

          {compareOpen && pair && (
            <div className="compare-controls">
              <div className="compare-picks">
                <label>
                  <span className="sr-only">First generation</span>
                  <select
                    aria-label="First generation"
                    value={pair[0].generationId}
                    onChange={(event) => setCompareIds([event.target.value, pair[1].generationId])}
                  >
                    {asset.generations.map((item) => (
                      <option key={item.generationId} value={item.generationId}>
                        {item.generationId}
                      </option>
                    ))}
                  </select>
                </label>
                <span aria-hidden="true">vs</span>
                <label>
                  <span className="sr-only">Second generation</span>
                  <select
                    aria-label="Second generation"
                    value={pair[1].generationId}
                    onChange={(event) => setCompareIds([pair[0].generationId, event.target.value])}
                  >
                    {asset.generations.map((item) => (
                      <option key={item.generationId} value={item.generationId}>
                        {item.generationId}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="segmented" role="group" aria-label="Compare mode">
                {(
                  [
                    ["side", "Side by side"],
                    ["curtain", "Curtain"],
                    ["onion", "Onion"],
                    ["diff", "Diff"],
                  ] as [CompareVariant, string][]
                ).map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={compareVariant === value ? "active" : ""}
                    aria-pressed={compareVariant === value}
                    onClick={() => {
                      setCompareVariant(value);
                      if (value !== "side") setDraft(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="row-actions toolbar-actions">
            <button
              type="button"
              className={drawerVisible ? "active" : ""}
              aria-pressed={drawerVisible}
              title="Toggle comments (Tab)"
              onClick={toggleDrawer}
            >
              Comments{openCount ? ` (${openCount})` : ""}
            </button>
            <button
              type="button"
              className={compareOpen ? "active" : ""}
              aria-pressed={compareOpen}
              disabled={!parent && !compareOpen}
              title={parent ? `Compare with ${parent.generationId}` : "This generation has no parent"}
              onClick={toggleCompare}
            >
              {compareOpen ? "Close compare" : "Compare with parent"}
            </button>
            <button
              type="button"
              className="icon-btn"
              ref={moreRef}
              aria-label="Generation actions"
              title="Generation actions"
              aria-haspopup="menu"
              aria-expanded={Boolean(menu)}
              onClick={openMoreMenu}
            >
              <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true">
                <circle cx="3" cy="8" r="1.3" />
                <circle cx="8" cy="8" r="1.3" />
                <circle cx="13" cy="8" r="1.3" />
              </svg>
            </button>
          </div>
        </div>

        {!compareOpen && claimedOpen.length > 0 && review && (
          <VerifyBar
            items={claimedOpen}
            index={Math.min(verifyIndex, claimedOpen.length - 1)}
            onIndex={setVerifyIndex}
            generation={generation}
            reviewId={review.id}
            numbersById={numbersById}
            busyId={verifyBusy}
            onAccept={acceptVerify}
            onReject={rejectVerify}
          />
        )}

        {error && (
          <div className="workspace-error" role="alert">
            <span>{error}</span>
            <button type="button" className="ghost small" onClick={() => setError(null)}>
              Dismiss
            </button>
          </div>
        )}

        <div className="stage-wrap" ref={stageRef}>
          {compareOpen && pair ? (
            <CompareStage
              pair={pair}
              annotations={review?.annotations ?? []}
              numbersById={numbersById}
              selectedId={selectedAnnotationId}
              variant={compareVariant}
              sharedState={shared}
              onSharedStateChange={setShared}
              interactiveB
              draft={compareDraft}
              spaceHeld={spaceHeld}
              onRegionDrawn={(result, targetGeneration, targetFile) =>
                handleRegionDrawn(result, targetGeneration, targetFile)
              }
              onSelectAnnotation={(id) => {
                const found = review?.annotations.find((annotation) => annotation.id === id);
                if (found) locateAnnotation(found);
              }}
              onGeometryCommit={handleGeometryCommit}
            />
          ) : (
            <ViewerHost
              generation={generation}
              file={file}
              annotations={annotations}
              numbersById={numbersById}
              selectedId={selectedAnnotationId}
              mode="review"
              sharedState={shared}
              onSharedStateChange={setShared}
              onRegionDrawn={(result) => handleRegionDrawn(result)}
              onSelectAnnotation={(id) => {
                setSelectedAnnotationId(id);
                setDrawerOpen(true);
                setFocusMode(false);
              }}
              onGeometryCommit={handleGeometryCommit}
              spaceHeld={spaceHeld}
              focus={focusCamera}
              draft={draftPreview}
            />
          )}

          {draft && composerPos && (
            <Composer
              key={`${draft.generationId}-${draft.file.path}-${draft.result.rect.x}-${draft.result.rect.y}-${draft.result.rect.w}-${draft.result.rect.h}`}
              draft={draft}
              position={composerPos}
              onSave={saveDraft}
              onCancel={() => setDraft(null)}
            />
          )}
        </div>

        {!focusMode && (
          <section className="filmstrip" aria-label="Generations">
            <span className="strip-label">Versions</span>
            <div className="frames" ref={framesRef}>
              {asset.generations.map((item) => {
                const preview = previewFile(item);
                const isImage = Boolean(preview && preview.mediaType.startsWith("image/"));
                const picked = compareIds?.includes(item.generationId);
                return (
                  <div className="frame-wrap" key={item.generationId}>
                    <button
                      type="button"
                      className={`frame${item.generationId === generation.generationId ? " active" : ""}${
                        picked ? " picked" : ""
                      }`}
                      aria-pressed={item.generationId === generation.generationId}
                      aria-current={item.generationId === generation.generationId ? "true" : undefined}
                      title={`Round ${item.round}${item.parentGeneration ? `, from ${item.parentGeneration}` : ""}${
                        item.addresses.length ? `, addresses ${item.addresses.length}` : ""
                      }`}
                      onClick={() => {
                        if (compareOpen && pair) {
                          setMenu(null);
                        }
                        onSelectGeneration(item.generationId);
                      }}
                      onContextMenu={(event) => {
                        event.preventDefault();
                        setMenu({ x: event.clientX, y: event.clientY, generation: item });
                      }}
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
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </section>

      {drawerVisible && (
        <ReviewPanel
          key={asset.assetId}
          asset={asset}
          review={review}
          generations={asset.generations}
          currentGenerationId={generation.generationId}
          selectedAnnotationId={selectedAnnotationId}
          numbersById={numbersById}
          submitting={submitting}
          submitError={submitError}
          onReviewUpdated={onReviewUpdated}
          onLocate={locateAnnotation}
          onAnnotationDeleted={(id) => {
            if (selectedAnnotationId === id) setSelectedAnnotationId(null);
          }}
          onCommitGeneralNote={commitGeneralNote}
          onSubmit={submit}
        />
      )}

      {menu && (
        <div
          className="context-menu"
          role="menu"
          style={{
            left: Math.max(8, Math.min(menu.x, window.innerWidth - 220)),
            top: Math.max(8, Math.min(menu.y, window.innerHeight - 160)),
          }}
        >
          {menu.generation.generationId !== generation.generationId && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onSelectGeneration(menu.generation.generationId);
                setMenu(null);
              }}
            >
              Open {menu.generation.generationId}
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              void navigator.clipboard?.writeText(menu.generation.generationId).catch(() => undefined);
              setMenu(null);
            }}
          >
            Copy generation id
          </button>
          <button
            type="button"
            role="menuitem"
            className="menu-danger"
            onClick={() => {
              setDeleteError(null);
              setPendingDelete(menu.generation);
              setMenu(null);
            }}
          >
            Delete generation…
          </button>
        </div>
      )}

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
              <button
                type="button"
                className="primary danger-solid"
                onClick={() => void confirmDelete()}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete generation"}
              </button>
            </div>
            {deleteError && <p className="error">{deleteError}</p>}
          </div>
        </div>
      )}

      {submitResult && (
        <div className="dialog-backdrop" onClick={() => setSubmitResult(null)}>
          <div
            className="dialog submit-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="submit-dialog-title">Review submitted</h2>
            <p className="tool-note">
              The packet and briefs are on disk. A waiting agent can pick them up with{" "}
              <code>mockup wait &lt;project&gt;</code> or <code>GET /api/feedback</code>.
            </p>
            <div className="short-prompt">
              <pre className="prompt-short">{submitResult.submission.prompt}</pre>
              <button
                type="button"
                className="primary small"
                onClick={() => {
                  void navigator.clipboard?.writeText(submitResult.submission.prompt).catch(() => undefined);
                  setCopiedPrompt(true);
                  window.setTimeout(() => setCopiedPrompt(false), 1400);
                }}
              >
                {copiedPrompt ? "Copied" : "Copy short prompt"}
              </button>
            </div>
            <div className="submit-packet-path">
              <span className="tool-note">Packet</span>
              <code>{submitResult.packetDir}</code>
            </div>
            <button
              type="button"
              className="ghost small copy-path-btn"
              onClick={() => {
                void navigator.clipboard?.writeText(submitResult.packetDir).catch(() => undefined);
                setCopiedPath(true);
                window.setTimeout(() => setCopiedPath(false), 1400);
              }}
            >
              {copiedPath ? "Path copied" : "Copy packet path"}
            </button>
            <div className="brief-list">
              {(submitResult.briefs ?? [submitResult.primary]).map((brief) => (
                <details className="brief-item" key={brief.generationId}>
                  <summary>
                    <span className="mono">{brief.generationId}</span>
                    <span className="tool-note">
                      {submitResult.submission.briefs.find((item) => item.generationId === brief.generationId)?.addresses
                        .length ?? 0}{" "}
                      addressed
                    </span>
                  </summary>
                  <p className="tool-note">{brief.briefPath}</p>
                  <pre className="brief">{brief.brief}</pre>
                </details>
              ))}
            </div>
            <p className="tool-note submit-wait">
              Wait command: <code>mockup wait {projectRoot}</code>
            </p>
            <div className="dialog-actions">
              <button type="button" className="primary" onClick={() => setSubmitResult(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
