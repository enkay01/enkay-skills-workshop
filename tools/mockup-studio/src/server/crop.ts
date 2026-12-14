import { mkdir } from "node:fs/promises";
import { dirname } from "node:path";
import sharp from "sharp";
import type { Rect } from "../protocol";

export interface CropResult {
  width: number;
  height: number;
  left: number;
  top: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export async function cropSource(sourceAbs: string, rect: Rect, outAbs: string): Promise<CropResult | null> {
  const meta = await sharp(sourceAbs).metadata();
  const W = meta.width;
  const H = meta.height;
  if (!W || !H) return null;

  const x = rect.x * W;
  const y = rect.y * H;
  const w = rect.w * W;
  const h = rect.h * H;
  const pad = Math.max(8, Math.round(Math.max(w, h) * 0.25));

  const left = clamp(Math.floor(x - pad), 0, W - 1);
  const top = clamp(Math.floor(y - pad), 0, H - 1);
  const right = clamp(Math.ceil(x + w + pad), left + 1, W);
  const bottom = clamp(Math.ceil(y + h + pad), top + 1, H);
  const width = right - left;
  const height = bottom - top;

  await mkdir(dirname(outAbs), { recursive: true });
  await sharp(sourceAbs).extract({ left, top, width, height }).png().toFile(outAbs);
  return { width, height, left, top };
}