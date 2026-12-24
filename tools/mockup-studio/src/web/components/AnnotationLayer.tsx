import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { clamp01, rectFromPoints, type Annotation, type Rect } from "../../protocol";

interface DraftPreview {
  rect: Rect;
  pin?: { x: number; y: number };
}

interface Props {
  annotations: Annotation[];
  numbersById?: Record<string, number>;
  selectedId: string | null;
  interactive: boolean;
  readOnly?: boolean;
  passThrough?: boolean;
  spaceHeld?: boolean;
  draft?: DraftPreview | null;
  onDraw: (result: { rect: Rect; pin?: { x: number; y: number } }) => void;
  onSelect: (id: string) => void;
  onGeometryCommit?: (annotation: Annotation, rect: Rect, pin?: { x: number; y: number }) => void;
}

interface Point {
  x: number;
  y: number;
}

type ResizeDir = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
const HANDLES: ResizeDir[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

function clampRect(x: number, y: number, w: number, h: number): Rect {
  const minSize = 0.01;
  const nw = Math.min(1, Math.max(minSize, w));
  const nh = Math.min(1, Math.max(minSize, h));
  return {
    x: clamp01(Math.min(x, 1 - nw)),
    y: clamp01(Math.min(y, 1 - nh)),
    w: nw,
    h: nh,
  };
}

function moveRect(rect: Rect, dx: number, dy: number): Rect {
  return {
    x: Math.min(1 - rect.w, Math.max(0, rect.x + dx)),
    y: Math.min(1 - rect.h, Math.max(0, rect.y + dy)),
    w: rect.w,
    h: rect.h,
  };
}

function resizeRect(orig: Rect, dir: ResizeDir, dx: number, dy: number): Rect {
  let left = orig.x;
  let top = orig.y;
  let right = orig.x + orig.w;
  let bottom = orig.y + orig.h;
  if (dir.includes("w")) left = Math.min(right - 0.01, Math.max(0, left + dx));
  if (dir.includes("e")) right = Math.max(left + 0.01, Math.min(1, right + dx));
  if (dir.includes("n")) top = Math.min(bottom - 0.01, Math.max(0, top + dy));
  if (dir.includes("s")) bottom = Math.max(top + 0.01, Math.min(1, bottom + dy));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

function pinRect(point: Point): Rect {
  const w = 0.12;
  const h = 0.12;
  return {
    x: Math.min(1 - w, Math.max(0, point.x - w / 2)),
    y: Math.min(1 - h, Math.max(0, point.y - h / 2)),
    w,
    h,
  };
}

export const AnnotationLayer = forwardRef<HTMLDivElement, Props>(function AnnotationLayer(
  {
    annotations,
    numbersById,
    selectedId,
    interactive,
    readOnly,
    passThrough,
    spaceHeld,
    draft,
    onDraw,
    onSelect,
    onGeometryCommit,
  },
  forwardedRef,
) {
  const layerRef = useRef<HTMLDivElement>(null);
  const [creating, setCreating] = useState(false);
  const [preview, setPreview] = useState<Rect | null>(null);
  const createRef = useRef<{ start: Point; startPx: Point; pointerId: number } | null>(null);
  const gestureRef = useRef<{
    kind: "move" | "resize";
    annotation: Annotation;
    dir?: ResizeDir;
    start: Point;
    pointerId: number;
    orig: Rect;
    moved: boolean;
  } | null>(null);
  const [override, setOverride] = useState<{ id: string; rect: Rect; pin?: Point } | null>(null);
  const overrideRef = useRef<typeof override>(null);
  overrideRef.current = override;
  const callbacks = useRef({ onDraw, onGeometryCommit });
  callbacks.current = { onDraw, onGeometryCommit };

  const setRefs = (element: HTMLDivElement | null) => {
    layerRef.current = element;
    if (typeof forwardedRef === "function") forwardedRef(element);
    else if (forwardedRef) forwardedRef.current = element;
  };

  const normalize = (clientX: number, clientY: number): Point => {
    const rect = layerRef.current!.getBoundingClientRect();
    return {
      x: clamp01((clientX - rect.left) / Math.max(1, rect.width)),
      y: clamp01((clientY - rect.top) / Math.max(1, rect.height)),
    };
  };

  // Create gesture: click for a pin, drag for a region.
  useEffect(() => {
    if (!creating) return;
    const move = (event: PointerEvent) => {
      const start = createRef.current;
      if (!start || event.pointerId !== start.pointerId) return;
      const point = normalize(event.clientX, event.clientY);
      const rect = rectFromPoints(start.start.x, start.start.y, point.x, point.y);
      setPreview(rect.w > 0.003 || rect.h > 0.003 ? rect : null);
    };
    const finish = (event: PointerEvent | null) => {
      const start = createRef.current;
      createRef.current = null;
      setCreating(false);
      setPreview(null);
      if (!start || !event) return;
      const movedPx = Math.hypot(event.clientX - start.startPx.x, event.clientY - start.startPx.y);
      const point = normalize(event.clientX, event.clientY);
      const rect = rectFromPoints(start.start.x, start.start.y, point.x, point.y);
      if (movedPx < 5 || (rect.w < 0.005 && rect.h < 0.005)) {
        const pin = point;
        callbacks.current.onDraw({ rect: pinRect(pin), pin });
      } else if (rect.w > 0.005 && rect.h > 0.005) {
        callbacks.current.onDraw({ rect });
      }
    };
    const up = (event: PointerEvent) => finish(event);
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", () => finish(null));
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", key);
    };
  }, [creating]);

  // Move / resize gesture on an existing annotation.
  useEffect(() => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    const move = (event: PointerEvent) => {
      if (event.pointerId !== gesture.pointerId) return;
      const point = normalize(event.clientX, event.clientY);
      const dx = point.x - gesture.start.x;
      const dy = point.y - gesture.start.y;
      if (!gesture.moved && Math.hypot(event.movementX, event.movementY) === 0) return;
      const pxDist = Math.abs(dx) * (layerRef.current?.clientWidth ?? 1);
      const pyDist = Math.abs(dy) * (layerRef.current?.clientHeight ?? 1);
      if (!gesture.moved && pxDist < 2 && pyDist < 2) return;
      gesture.moved = true;
      if (gesture.kind === "move") {
        const rect = moveRect(gesture.orig, dx, dy);
        const anchor = gesture.annotation.anchor;
        const pin =
          anchor.kind === "2d" && anchor.pin
            ? { x: clamp01(anchor.pin.x + dx), y: clamp01(anchor.pin.y + dy) }
            : undefined;
        setOverride({ id: gesture.annotation.id, rect, pin });
      } else if (gesture.dir) {
        const rect = resizeRect(gesture.orig, gesture.dir, dx, dy);
        setOverride({ id: gesture.annotation.id, rect });
      }
    };
    const finish = (event: PointerEvent | null) => {
      const active = gestureRef.current;
      gestureRef.current = null;
      if (!active) return;
      const current = overrideRef.current;
      setOverride(null);
      if (!active.moved || !current || !event) return;
      callbacks.current.onGeometryCommit?.(active.annotation, current.rect, current.pin);
    };
    const up = (event: PointerEvent) => finish(event);
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", () => finish(null));
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", key);
    };
  }, [override?.id]);

  const ordered = useMemo(() => {
    const list = [...annotations];
    list.sort((a, b) => {
      const aPin = a.anchor.kind === "2d" && a.anchor.pin ? 1 : 0;
      const bPin = b.anchor.kind === "2d" && b.anchor.pin ? 1 : 0;
      if (aPin !== bPin) return aPin - bPin;
      const aArea = a.anchor.rect.w * a.anchor.rect.h;
      const bArea = b.anchor.rect.w * b.anchor.rect.h;
      return bArea - aArea;
    });
    return list;
  }, [annotations]);

  if (!interactive && !readOnly && annotations.length === 0 && !draft) return null;

  return (
    <div
      ref={setRefs}
      className={`ann-layer${interactive ? " drawing" : ""}${passThrough ? " pass-through" : ""}${
        spaceHeld ? " pan-ready" : ""
      }`}
      onPointerDown={(event) => {
        if (!interactive || readOnly || spaceHeld || event.button !== 0) return;
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        event.stopPropagation();
        createRef.current = {
          start: normalize(event.clientX, event.clientY),
          startPx: { x: event.clientX, y: event.clientY },
          pointerId: event.pointerId,
        };
        setCreating(true);
      }}
    >
      {ordered.map((annotation) => {
        const base = annotation.anchor.rect;
        const isOverride = override?.id === annotation.id;
        const r = isOverride ? override!.rect : base;
        const pin =
          annotation.anchor.kind === "2d" && annotation.anchor.pin
            ? isOverride && override!.pin
              ? override!.pin
              : annotation.anchor.pin
            : undefined;
        const selected = selectedId === annotation.id;
        const number = numbersById?.[annotation.id] ?? "";
        const styleBase = { left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` };
        if (pin) {
          return (
            <div
              key={annotation.id}
              className={`ann-pin kind-${annotation.kind} severity-${annotation.severity} status-${annotation.status}${
                selected ? " selected" : ""
              }`}
              style={{ left: `${pin.x * 100}%`, top: `${pin.y * 100}%`, zIndex: selected ? 120 : 100 }}
              data-annotation-id={annotation.id}
            >
              <button
                type="button"
                className="ann-pin-dot"
                aria-label={`Annotation ${number}: ${annotation.note || "no note"}`}
                title={annotation.note}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  if (!interactive || readOnly || spaceHeld || event.button !== 0) return;
                  gestureRef.current = {
                    kind: "move",
                    annotation,
                    start: normalize(event.clientX, event.clientY),
                    pointerId: event.pointerId,
                    orig: base,
                    moved: false,
                  };
                  setOverride({ id: annotation.id, rect: base, pin });
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  onSelect(annotation.id);
                }}
              >
                <span className="ann-badge">{number}</span>
              </button>
              {selected && (
                <div className="ann-label">{annotation.note || "No note yet"}</div>
              )}
            </div>
          );
        }
        return (
          <div
            key={annotation.id}
            className={`ann-box kind-${annotation.kind} severity-${annotation.severity} status-${annotation.status}${
              selected ? " selected" : ""
            }`}
            style={{ ...styleBase, zIndex: selected ? 110 : undefined }}
            title={annotation.note}
            data-annotation-id={annotation.id}
            onPointerDown={(event) => {
              event.stopPropagation();
              if (event.target !== event.currentTarget && !(event.target as HTMLElement).classList.contains("ann-badge")) {
                return;
              }
              if (!interactive || readOnly || spaceHeld || event.button !== 0) return;
              gestureRef.current = {
                kind: "move",
                annotation,
                start: normalize(event.clientX, event.clientY),
                pointerId: event.pointerId,
                orig: base,
                moved: false,
              };
              setOverride({ id: annotation.id, rect: base });
            }}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(annotation.id);
            }}
          >
            <span className="ann-badge">{number}</span>
            {selected && interactive && !readOnly && (
              <>
                {HANDLES.map((dir) => (
                  <button
                    key={dir}
                    type="button"
                    className={`ann-handle handle-${dir}`}
                    aria-label={`Resize ${dir}`}
                    onPointerDown={(event) => {
                      event.stopPropagation();
                      event.preventDefault();
                      if (spaceHeld) return;
                      gestureRef.current = {
                        kind: "resize",
                        annotation,
                        dir,
                        start: normalize(event.clientX, event.clientY),
                        pointerId: event.pointerId,
                        orig: base,
                        moved: false,
                      };
                      setOverride({ id: annotation.id, rect: base });
                    }}
                    onClick={(event) => event.stopPropagation()}
                  />
                ))}
                <div className="ann-label">{annotation.note || "No note yet"}</div>
              </>
            )}
          </div>
        );
      })}
      {preview && (
        <div
          className="ann-draft"
          style={{
            left: `${preview.x * 100}%`,
            top: `${preview.y * 100}%`,
            width: `${preview.w * 100}%`,
            height: `${preview.h * 100}%`,
          }}
        />
      )}
      {!preview && draft && (
        draft.pin ? (
          <div
            className="ann-pin ann-pin-draft"
            style={{ left: `${draft.pin.x * 100}%`, top: `${draft.pin.y * 100}%`, zIndex: 130 }}
          >
            <span className="ann-pin-dot draft-dot">
              <span className="ann-badge">+</span>
            </span>
          </div>
        ) : (
          <div
            className="ann-draft persisted"
            style={{
              left: `${draft.rect.x * 100}%`,
              top: `${draft.rect.y * 100}%`,
              width: `${draft.rect.w * 100}%`,
              height: `${draft.rect.h * 100}%`,
            }}
          >
            <span className="ann-badge draft-badge">+</span>
          </div>
        )
      )}
    </div>
  );
});
