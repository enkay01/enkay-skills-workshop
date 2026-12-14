import { forwardRef, useEffect, useRef, useState } from "react";
import { clamp01, rectFromPoints, type Annotation, type Rect } from "../../protocol";

interface Props {
  annotations: Annotation[];
  selectedId: string | null;
  drawMode: boolean;
  onDraw: (rect: Rect) => void;
  onSelect: (id: string) => void;
}

interface Point {
  x: number;
  y: number;
}

export const AnnotationLayer = forwardRef<HTMLDivElement, Props>(function AnnotationLayer(
  { annotations, selectedId, drawMode, onDraw, onSelect },
  forwardedRef,
) {
  const layerRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<Point | null>(null);
  const onDrawRef = useRef(onDraw);
  onDrawRef.current = onDraw;
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<Rect | null>(null);

  const setRefs = (element: HTMLDivElement | null) => {
    layerRef.current = element;
    if (typeof forwardedRef === "function") forwardedRef(element);
    else if (forwardedRef) forwardedRef.current = element;
  };

  const normalize = (event: { clientX: number; clientY: number }): Point => {
    const rect = layerRef.current!.getBoundingClientRect();
    return {
      x: clamp01((event.clientX - rect.left) / rect.width),
      y: clamp01((event.clientY - rect.top) / rect.height),
    };
  };

  useEffect(() => {
    if (!dragging) return;
    const move = (event: PointerEvent) => {
      const start = startRef.current;
      if (!start) return;
      const point = normalize(event);
      setPreview(rectFromPoints(start.x, start.y, point.x, point.y));
    };
    const finish = (event: PointerEvent | null) => {
      const start = startRef.current;
      startRef.current = null;
      setDragging(false);
      setPreview(null);
      if (!start) return;
      if (!event) return;
      const point = normalize(event);
      const rect = rectFromPoints(start.x, start.y, point.x, point.y);
      if (rect.w > 0.005 && rect.h > 0.005) onDrawRef.current(rect);
    };
    const up = (event: PointerEvent) => finish(event);
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("keydown", key);
    };
  }, [dragging]);

  return (
    <div
      ref={setRefs}
      className={`ann-layer${drawMode ? " drawing" : ""}`}
      onPointerDown={(event) => {
        if (!drawMode || event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        const point = normalize(event);
        startRef.current = point;
        setPreview({ x: point.x, y: point.y, w: 0, h: 0 });
        setDragging(true);
      }}
    >
      {annotations.map((annotation) => {
        const r = annotation.anchor.rect;
        return (
          <button
            key={annotation.id}
            type="button"
            className={`ann-box kind-${annotation.kind} severity-${annotation.severity} status-${annotation.status}${selectedId === annotation.id ? " selected" : ""}`}
            style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }}
            title={annotation.note}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onSelect(annotation.id);
            }}
          />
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
    </div>
  );
});