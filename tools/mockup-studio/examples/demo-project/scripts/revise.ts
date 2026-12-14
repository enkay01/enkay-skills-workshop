import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";
import { PacketSchema } from "../../../src/protocol";
import { DEMO_ROOT, LIGHTHOUSE_ASSET } from "./emit";
import { pixelRect } from "./geometry";

export interface RevisionResult {
  generationId: string;
  dir: string;
  primary: string;
  manifestPath: string;
}

type Blend = "soft-light" | "screen" | "overlay";

function operationFor(note: string): { color: { r: number; g: number; b: number; alpha: number }; blend: Blend } {
  const text = note.toLowerCase();
  if (/(cold|warm|sky|colour|color|hue|green)/.test(text)) {
    return { color: { r: 255, g: 166, b: 90, alpha: 0.55 }, blend: "soft-light" };
  }
  if (/(dim|faint|dark|bright|beam|glow|light)/.test(text)) {
    return { color: { r: 255, g: 244, b: 210, alpha: 0.55 }, blend: "screen" };
  }
  if (/(contrast|sharp)/.test(text)) {
    return { color: { r: 255, g: 255, b: 255, alpha: 0.35 }, blend: "overlay" };
  }
  return { color: { r: 120, g: 200, b: 170, alpha: 0.4 }, blend: "overlay" };
}

export async function reviseFromPacket(
  packetPath: string,
  options: { root?: string; generationId?: string } = {},
): Promise<RevisionResult> {
  const root = options.root ?? DEMO_ROOT;
  const packet = PacketSchema.parse(JSON.parse(await readFile(packetPath, "utf8")));
  const open = packet.annotations.filter((annotation) => annotation.status === "open");
  if (!open.length) throw new Error("No open annotations in packet");

  const parents = [...new Set(open.map((annotation) => annotation.generationId))];
  if (parents.length > 1) throw new Error(`Revise one generation at a time. Packet spans: ${parents.join(", ")}`);
  const parentId = parents[0];

  const parentDir = join(root, "runs", LIGHTHOUSE_ASSET, parentId);
  const parentManifest = JSON.parse(await readFile(join(parentDir, "manifest.json"), "utf8")) as {
    files: { path: string; role: string }[];
    prompt?: string;
    model?: string;
    parameters?: Record<string, unknown>;
  };
  const parentFile = parentManifest.files.find((file) => file.role === "primary") ?? parentManifest.files[0];
  const sourcePath = join(parentDir, parentFile.path);
  const meta = await sharp(sourcePath).metadata();
  const width = meta.width;
  const height = meta.height;
  if (!width || !height) throw new Error(`Could not read dimensions of ${sourcePath}`);

  const generationId = options.generationId ?? `${parentId}-rev`;
  const outDir = join(root, "runs", LIGHTHOUSE_ASSET, generationId);
  if (existsSync(outDir)) throw new Error(`Generation already exists: ${outDir}`);
  await mkdir(outDir, { recursive: true });

  const composites: { input: Buffer; left: number; top: number }[] = [];
  for (const annotation of open) {
    const region = pixelRect(annotation.anchor.rect, width, height);
    const slice = await sharp(sourcePath).extract(region).toBuffer();
    const { color, blend } = operationFor(annotation.note);
    const overlay = await sharp({ create: { width: region.width, height: region.height, channels: 4, background: color } })
      .png()
      .toBuffer();
    const edited = await sharp(slice).composite([{ input: overlay, blend }]).png().toBuffer();
    composites.push({ input: edited, left: region.left, top: region.top });
  }

  const outputPath = join(outDir, parentFile.path);
  await sharp(sourcePath).composite(composites).png().toFile(outputPath);
  await sharp(outputPath).resize(320, 240).png().toFile(join(outDir, "thumb.png"));

  const manifest = {
    schema: "mockup/run@1",
    assetId: LIGHTHOUSE_ASSET,
    assetType: "image",
    generationId,
    parentGeneration: parentId,
    addresses: open.map((annotation) => annotation.id),
    prompt: parentManifest.prompt,
    model: "demo-agent-reviser",
    parameters: { ...(parentManifest.parameters ?? {}), packet: relative(root, packetPath) },
    createdAt: new Date().toISOString(),
    notes: `Revision of ${parentId} addressing ${open.length} annotation${open.length === 1 ? "" : "s"}`,
    files: [
      { path: parentFile.path, role: "primary", mediaType: "image/png", width, height },
      { path: "thumb.png", role: "preview", mediaType: "image/png", width: 320, height: 240 },
    ],
  };
  const manifestPath = join(outDir, "manifest.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { generationId, dir: outDir, primary: outputPath, manifestPath };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const packet = process.argv[2];
  if (!packet) {
    console.error("Usage: tsx revise.ts <packet.json> [generation-id]");
    process.exitCode = 1;
  } else {
    const result = await reviseFromPacket(packet, { generationId: process.argv[3] });
    console.log(`Emitted ${result.generationId} at ${result.dir}`);
  }
}