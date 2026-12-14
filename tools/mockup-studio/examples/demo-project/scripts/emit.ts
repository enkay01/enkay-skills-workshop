import { existsSync } from "node:fs";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import sharp from "sharp";

export const DEMO_ROOT = fileURLToPath(new URL("..", import.meta.url));
export const WIDTH = 1024;
export const HEIGHT = 768;
export const LIGHTHOUSE_ASSET = "lighthouse";

interface Look {
  skyTop: string;
  skyBottom: string;
  band: string;
  bandOpacity: number;
  sunOpacity: number;
  beamOpacity: number;
  birdScale: number;
  stripe: string;
}

const LOOKS: Record<string, Look> = {
  "lh-001": {
    skyTop: "#2b4a63",
    skyBottom: "#7f9ba6",
    band: "#6f8fa6",
    bandOpacity: 0.25,
    sunOpacity: 0.8,
    beamOpacity: 0.25,
    birdScale: 1,
    stripe: "#c9bfae",
  },
  "lh-002": {
    skyTop: "#435a6d",
    skyBottom: "#c6a281",
    band: "#8aa6a0",
    bandOpacity: 0.3,
    sunOpacity: 0.9,
    beamOpacity: 0.2,
    birdScale: 1.2,
    stripe: "#b8a892",
  },
  "lh-003": {
    skyTop: "#3a5b62",
    skyBottom: "#a6b5a0",
    band: "#5f8a8a",
    bandOpacity: 0.6,
    sunOpacity: 0.75,
    beamOpacity: 0.12,
    birdScale: 1.35,
    stripe: "#a99a86",
  },
};

function scene(look: Look): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${look.skyTop}"/>
      <stop offset="1" stop-color="${look.skyBottom}"/>
    </linearGradient>
    <linearGradient id="sea" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#24403f"/>
      <stop offset="1" stop-color="#122524"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffe9bd" stop-opacity="0.95"/>
      <stop offset="1" stop-color="#ffe9bd" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>
  <circle cx="790" cy="180" r="130" fill="url(#sun)"/>
  <circle cx="790" cy="180" r="46" fill="#f7dcb0" opacity="${look.sunOpacity}"/>
  <rect x="0" y="64" width="440" height="140" fill="${look.band}" opacity="${look.bandOpacity}"/>
  <path d="M0 520 Q 240 462 500 512 T 1024 500 V 768 H 0 Z" fill="#2c4741"/>
  <rect y="560" width="${WIDTH}" height="208" fill="url(#sea)"/>
  <g stroke="#33514c" stroke-width="3" opacity="0.55">
    <path d="M80 610 h120"/><path d="M280 640 h90"/><path d="M700 600 h150"/>
    <path d="M160 680 h140"/><path d="M620 690 h180"/><path d="M860 650 h100"/>
  </g>
  <path d="M0 690 Q 260 654 560 694 T 1024 682 V 768 H 0 Z" fill="#142827"/>
  <g>
    <path d="M480 560 L505 286 L551 286 L576 560 Z" fill="#efe9dc"/>
    <path d="M489 480 L497 388 L559 388 L567 480 Z" fill="${look.stripe}"/>
    <path d="M494 388 L500 322 L556 322 L562 388 Z" fill="#c8b8a0"/>
    <rect x="496" y="258" width="64" height="30" rx="5" fill="#22302d"/>
    <rect x="510" y="266" width="36" height="16" fill="#ffd98a"/>
    <path d="M528 274 L980 220 L980 330 Z" fill="#ffe6a3" opacity="${look.beamOpacity}"/>
    <path d="M476 560 L580 560 L596 584 L460 584 Z" fill="#1c2b29"/>
  </g>
  <g transform="translate(650 128) scale(${look.birdScale})" stroke="#1c2624" stroke-width="3" fill="none" stroke-linecap="round">
    <path d="M0 0 Q 10 -8 20 0 Q 30 -8 40 0"/>
  </g>
</svg>`;
}

const LIGHTHOUSE_MANIFESTS = [
  {
    generationId: "lh-001",
    parentGeneration: null,
    addresses: [] as string[],
    createdAt: "2026-12-14T09:00:00Z",
    notes: "First pass. Cool dusk, thin beam.",
    parameters: { seed: 11, variant: "base" },
  },
  {
    generationId: "lh-002",
    parentGeneration: "lh-001",
    addresses: [] as string[],
    createdAt: "2026-12-14T09:20:00Z",
    notes: "Warmer sky, bigger bird.",
    parameters: { seed: 12, variant: "warm" },
  },
  {
    generationId: "lh-003",
    parentGeneration: "lh-002",
    addresses: [] as string[],
    createdAt: "2026-12-14T09:40:00Z",
    notes: "More contrast. The sky band and the beam still look off.",
    parameters: { seed: 13, variant: "contrast" },
  },
];

function lighthouseManifest(entry: (typeof LIGHTHOUSE_MANIFESTS)[number]): string {
  return `${JSON.stringify(
    {
      schema: "mockup/run@1",
      assetId: LIGHTHOUSE_ASSET,
      assetType: "image",
      generationId: entry.generationId,
      parentGeneration: entry.parentGeneration,
      addresses: entry.addresses,
      prompt: "A lighthouse at dusk, painterly poster",
      model: "demo-svg-renderer",
      parameters: entry.parameters,
      createdAt: entry.createdAt,
      notes: entry.notes,
      files: [
        { path: "lighthouse.png", role: "primary", mediaType: "image/png", width: WIDTH, height: HEIGHT },
        { path: "thumb.png", role: "preview", mediaType: "image/png", width: 320, height: 240 },
      ],
    },
    null,
    2,
  )}\n`;
}

function cubeGltf(): string {
  const positions = new Float32Array([
    -0.5, -0.5, -0.5, 0.5, -0.5, -0.5, 0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
    -0.5, -0.5, 0.5, 0.5, -0.5, 0.5, 0.5, 0.5, 0.5, -0.5, 0.5, 0.5,
  ]);
  const normals = new Float32Array(24);
  for (let i = 0; i < 8; i += 1) {
    const x = positions[i * 3];
    const y = positions[i * 3 + 1];
    const z = positions[i * 3 + 2];
    const length = Math.hypot(x, y, z);
    normals[i * 3] = x / length;
    normals[i * 3 + 1] = y / length;
    normals[i * 3 + 2] = z / length;
  }
  const indices = new Uint16Array([
    4, 5, 6, 4, 6, 7,
    1, 0, 3, 1, 3, 2,
    0, 4, 7, 0, 7, 3,
    5, 1, 2, 5, 2, 6,
    7, 6, 2, 7, 2, 3,
    0, 1, 5, 0, 5, 4,
  ]);
  const buffer = Buffer.concat([Buffer.from(positions.buffer), Buffer.from(normals.buffer), Buffer.from(indices.buffer)]);
  return `${JSON.stringify(
    {
      asset: { version: "2.0", generator: "mockup-studio-demo" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }],
      materials: [
        {
          pbrMetallicRoughness: {
            baseColorFactor: [0.18, 0.55, 0.46, 1],
            metallicFactor: 0.15,
            roughnessFactor: 0.5,
          },
          doubleSided: true,
        },
      ],
      buffers: [
        {
          uri: `data:application/octet-stream;base64,${buffer.toString("base64")}`,
          byteLength: buffer.length,
        },
      ],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: 96, target: 34962 },
        { buffer: 0, byteOffset: 96, byteLength: 96, target: 34962 },
        { buffer: 0, byteOffset: 192, byteLength: 72, target: 34963 },
      ],
      accessors: [
        {
          bufferView: 0,
          componentType: 5126,
          count: 8,
          type: "VEC3",
          min: [-0.5, -0.5, -0.5],
          max: [0.5, 0.5, 0.5],
        },
        { bufferView: 1, componentType: 5126, count: 8, type: "VEC3" },
        { bufferView: 2, componentType: 5123, count: 36, type: "SCALAR" },
      ],
    },
    null,
    2,
  )}\n`;
}

const CHECK_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
  <rect x="2" y="2" width="20" height="20" rx="6" fill="#1d6a55"/>
  <path d="M7 12.5l3.2 3.2L17.5 8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;

const LANDING_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Field notes</title>
<style>
  body { margin: 0; font-family: ui-sans-serif, system-ui, sans-serif; background: #f4f1e8; color: #1c201d; }
  main { max-width: 680px; margin: 0 auto; padding: 64px 28px; }
  h1 { font-size: 44px; letter-spacing: -0.04em; margin: 0 0 12px; }
  p { color: #5b625c; line-height: 1.5; }
  .card { margin-top: 28px; padding: 20px; background: #fffdf7; border: 1px solid #ddd7c8; border-radius: 12px; }
  button { font: inherit; padding: 10px 14px; border-radius: 8px; border: 1px solid #1c201d; background: #1c201d; color: #fff; }
</style>
</head>
<body>
<main>
  <h1>Field notes</h1>
  <p>A quiet landing page for a small studio that writes about places.</p>
  <div class="card">
    <strong>Latest dispatch</strong>
    <p>Three days on the north coast, with sketches and a short log.</p>
    <button>Read the log</button>
  </div>
</main>
</body>
</html>
`;

async function writeIfMissing(path: string, write: () => Promise<void>): Promise<boolean> {
  if (existsSync(path)) return false;
  await write();
  return true;
}

export async function emitDemo(options: { root?: string; reset?: boolean } = {}): Promise<string[]> {
  const root = options.root ?? DEMO_ROOT;
  const runs = join(root, "runs");
  if (options.reset) await rm(runs, { recursive: true, force: true });
  const written: string[] = [];

  for (const entry of LIGHTHOUSE_MANIFESTS) {
    const dir = join(runs, LIGHTHOUSE_ASSET, entry.generationId);
    const created = await writeIfMissing(join(dir, "manifest.json"), async () => {
      await mkdir(dir, { recursive: true });
      const svg = Buffer.from(scene(LOOKS[entry.generationId]));
      await sharp(svg).png().toFile(join(dir, "lighthouse.png"));
      await sharp(svg).resize(320, 240).png().toFile(join(dir, "thumb.png"));
      await writeFile(join(dir, "manifest.json"), lighthouseManifest(entry));
    });
    if (created) written.push(join(dir, "manifest.json"));
  }

  const cubeDir = join(runs, "orbit-cube", "cube-001");
  const cubeCreated = await writeIfMissing(join(cubeDir, "manifest.json"), async () => {
    await mkdir(cubeDir, { recursive: true });
    await writeFile(join(cubeDir, "cube.gltf"), cubeGltf());
    await writeFile(
      join(cubeDir, "manifest.json"),
      `${JSON.stringify(
        {
          schema: "mockup/run@1",
          assetId: "orbit-cube",
          assetType: "model3d",
          generationId: "cube-001",
          parentGeneration: null,
          addresses: [],
          prompt: "A simple teal cube for the 3D viewer",
          model: "demo-gltf-writer",
          parameters: { seed: 1 },
          createdAt: "2026-12-14T10:00:00Z",
          notes: "One cube, eight vertices.",
          files: [{ path: "cube.gltf", role: "primary", mediaType: "model/gltf+json" }],
        },
        null,
        2,
      )}\n`,
    );
  });
  if (cubeCreated) written.push(join(cubeDir, "manifest.json"));

  const iconDir = join(runs, "check-icon", "icon-001");
  const iconCreated = await writeIfMissing(join(iconDir, "manifest.json"), async () => {
    await mkdir(iconDir, { recursive: true });
    await writeFile(join(iconDir, "check.svg"), CHECK_ICON);
    await writeFile(
      join(iconDir, "manifest.json"),
      `${JSON.stringify(
        {
          schema: "mockup/run@1",
          assetId: "check-icon",
          assetType: "icon-set",
          generationId: "icon-001",
          parentGeneration: null,
          addresses: [],
          prompt: "A rounded check icon",
          model: "demo-svg-writer",
          parameters: {},
          createdAt: "2026-12-14T10:10:00Z",
          notes: "SVG icon.",
          files: [{ path: "check.svg", role: "primary", mediaType: "image/svg+xml" }],
        },
        null,
        2,
      )}\n`,
    );
  });
  if (iconCreated) written.push(join(iconDir, "manifest.json"));

  const uiDir = join(runs, "landing-mock", "ui-001");
  const uiCreated = await writeIfMissing(join(uiDir, "manifest.json"), async () => {
    await mkdir(uiDir, { recursive: true });
    await writeFile(join(uiDir, "index.html"), LANDING_HTML);
    await writeFile(
      join(uiDir, "manifest.json"),
      `${JSON.stringify(
        {
          schema: "mockup/run@1",
          assetId: "landing-mock",
          assetType: "ui",
          generationId: "ui-001",
          parentGeneration: null,
          addresses: [],
          prompt: "A quiet landing page for a field notes studio",
          model: "demo-html-writer",
          parameters: {},
          createdAt: "2026-12-14T10:20:00Z",
          notes: "HTML mockup. Add a screenshot file to annotate it.",
          files: [{ path: "index.html", role: "primary", mediaType: "text/html" }],
        },
        null,
        2,
      )}\n`,
    );
  });
  if (uiCreated) written.push(join(uiDir, "manifest.json"));

  return written;
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const written = await emitDemo({ reset: process.argv.includes("--reset") });
  console.log(`Wrote ${written.length} generation(s) under ${join(DEMO_ROOT, "runs")}`);
  for (const path of written) console.log(`  ${path}`);
}