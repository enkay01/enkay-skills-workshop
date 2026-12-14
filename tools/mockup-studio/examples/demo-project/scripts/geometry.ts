import type { Rect } from "../../../src/protocol";

export interface PixelRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function pixelRect(rect: Rect, width: number, height: number): PixelRect {
  const left = Math.max(0, Math.round(rect.x * width));
  const top = Math.max(0, Math.round(rect.y * height));
  const right = Math.min(width, Math.round((rect.x + rect.w) * width));
  const bottom = Math.min(height, Math.round((rect.y + rect.h) * height));
  return {
    left,
    top,
    width: Math.max(1, right - left),
    height: Math.max(1, bottom - top),
  };
}