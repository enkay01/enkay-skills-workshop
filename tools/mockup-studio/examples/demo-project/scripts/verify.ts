import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { PacketSchema } from "../../../src/protocol";
import { pixelRect } from "./geometry";

export interface MaskedDiffResult {
  width: number;
  height: number;
  insideChanged: number;
  outsideChanged: number;
  insideTotal: number;
}

export async function maskedDiff(
  beforePath: string,
  afterPath: string,
  rects: { x: number; y: number; w: number; h: number }[],
  threshold = 8,
): Promise<MaskedDiffResult> {
  const before = await sharp(beforePath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const after = await sharp(afterPath).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (before.info.width !== after.info.width || before.info.height !== after.info.height) {
    throw new Error("Images have different dimensions");
  }
  const width = before.info.width;
  const height = before.info.height;
  const channels = before.info.channels;
  if (channels < 3) throw new Error("Expected an RGB image");

  const masks = rects.map((rect) => pixelRect(rect, width, height));
  const inMask = (x: number, y: number): boolean =>
    masks.some(
      (mask) =>
        x >= mask.left && x < mask.left + mask.width && y >= mask.top && y < mask.top + mask.height,
    );

  let insideChanged = 0;
  let outsideChanged = 0;
  let insideTotal = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * channels;
      const marked = inMask(x, y);
      if (marked) insideTotal += 1;
      const delta = Math.max(
        Math.abs(before.data[index] - after.data[index]),
        Math.abs(before.data[index + 1] - after.data[index + 1]),
        Math.abs(before.data[index + 2] - after.data[index + 2]),
      );
      if (delta > threshold) {
        if (marked) insideChanged += 1;
        else outsideChanged += 1;
      }
    }
  }

  return { width, height, insideChanged, outsideChanged, insideTotal };
}

const isMain = process.argv[1]?.endsWith("verify.ts");
if (isMain) {
  const args = process.argv.slice(2);
  const value = (flag: string): string | undefined => {
    const index = args.indexOf(flag);
    return index >= 0 ? args[index + 1] : undefined;
  };
  const before = value("--before");
  const after = value("--after");
  const packetPath = value("--packet");
  if (!before || !after || !packetPath) {
    console.error("Usage: tsx verify.ts --before <png> --after <png> --packet <packet.json>");
    process.exitCode = 1;
  } else {
    const packet = PacketSchema.parse(JSON.parse(await readFile(packetPath, "utf8")));
    const result = await maskedDiff(before, after, packet.annotations.map((annotation) => annotation.anchor.rect));
    console.log(JSON.stringify(result, null, 2));
    if (result.outsideChanged > 0 || result.insideChanged === 0) process.exitCode = 1;
  }
}