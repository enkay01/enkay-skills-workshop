import { copyFile, mkdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const TOOL_ROOT = fileURLToPath(new URL("..", import.meta.url));
const DEMO = join(TOOL_ROOT, "examples", "demo-project");
const CONCEPTS_DIR = join(DEMO, "concepts");
const SOURCE_RUNS = join(DEMO, "runs", "lighthouse");
const TARGET = join(DEMO, "runs", "studio-look");

interface Size {
  width: number;
  height: number;
  suffix: string;
}

interface Concept {
  id: string;
  html: string;
  pngBase: string;
  title: string;
  note: string;
  createdAt: string;
  parent?: string;
  addresses?: string[];
  sizes: Size[];
}

const DESKTOP: Size = { width: 1440, height: 900, suffix: "" };

const CONCEPTS: Concept[] = [
  {
    id: "look-a",
    html: "concept-a-light-table.html",
    pngBase: "concept-a",
    title: "Light table",
    note: "Artifact-first: asset rail, full-bleed stage, generation filmstrip, review inspector.",
    createdAt: "2026-12-14T11:00:00Z",
    sizes: [DESKTOP],
  },
  {
    id: "look-b",
    html: "concept-b-contact-wall.html",
    pngBase: "concept-b",
    title: "Contact wall",
    note: "Wall-first: a dense grid of candidates, numbered annotation pins, one detail rail.",
    createdAt: "2026-12-14T11:10:00Z",
    sizes: [DESKTOP],
  },
  {
    id: "look-c",
    html: "concept-c-review-queue.html",
    pngBase: "concept-c",
    title: "Review queue",
    note: "Queue-first: one artifact at a time, a ticket queue, and a composer that is always ready.",
    createdAt: "2026-12-14T11:20:00Z",
    sizes: [DESKTOP],
  },
  {
    id: "look-a-rev",
    html: "concept-a-light-table-v2.html",
    pngBase: "concept-a-rev",
    title: "Light table, revised",
    note: "Responsive pass: the rail collapses, the inspector becomes a bottom tray, and the stage keeps priority at laptop and phone widths.",
    createdAt: "2026-12-14T12:00:00Z",
    parent: "look-a",
    addresses: ["ann_mxn5nor4p2xh"],
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }, { width: 390, height: 844, suffix: "-mobile" }],
  },
  {
    id: "look-b-rev",
    html: "concept-b-contact-wall-v2.html",
    pngBase: "concept-b-rev",
    title: "Contact wall, revised",
    note: "Adds keep annotations, shortens the packet copy, and names the next action in plain words.",
    createdAt: "2026-12-14T12:10:00Z",
    parent: "look-b",
    addresses: ["ann_mxn5ow58018w", "ann_mxn5pravq7bb", "ann_mxn5qqg5fqd0"],
    sizes: [DESKTOP],
  },
  {
    id: "look-a-rev2",
    html: "concept-a-light-table-v3.html",
    pngBase: "concept-a-rev2",
    title: "Light table, third pass",
    note: "Removes the rail accent sliver and thumbnail chrome, drops the severity badge, and removes the raw export path.",
    createdAt: "2026-12-14T12:40:00Z",
    parent: "look-a-rev",
    addresses: ["ann_mxn7vxhfs9ye", "ann_mxn7whnsiu4z", "ann_mxn7x45lfqtu"],
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }, { width: 390, height: 844, suffix: "-mobile" }],
  },
  {
    id: "look-c-rev",
    html: "concept-c-review-queue-v2.html",
    pngBase: "concept-c-rev",
    title: "Review queue, revised",
    note: "New palette, no dotted metadata, hints moved into help, and read versus unread queue states with a matching count.",
    createdAt: "2026-12-14T12:20:00Z",
    parent: "look-c",
    addresses: ["ann_mxn5r6mkfy21"],
    sizes: [DESKTOP],
  },
  {
    id: "look-d-ledger",
    html: "lane-ledger.html",
    pngBase: "lane-ledger",
    title: "Ledger",
    note: "Precision instrument: warm paper, graphite ink, one cobalt accent, hairline components and a four-step type scale.",
    createdAt: "2026-12-14T13:30:00Z",
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }],
  },
  {
    id: "look-e-night-desk",
    html: "lane-night-desk.html",
    pngBase: "lane-night-desk",
    title: "Night desk",
    note: "Dark chrome around a light canvas: warm charcoal panels, coral signal, floating toolbar and tabbed inspector.",
    createdAt: "2026-12-14T13:40:00Z",
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }],
  },
  {
    id: "look-f-blueprint",
    html: "lane-blueprint.html",
    pngBase: "lane-blueprint",
    title: "Blueprint",
    note: "Technical bench: blue-black stage, grid, mono numerals, mint signal, measurement chips and a 3D-style ruler.",
    createdAt: "2026-12-14T13:50:00Z",
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }],
  },
  {
    id: "look-g-harbor",
    html: "gauntlet-polish.html",
    pngBase: "gauntlet-polish",
    title: "Harbor",
    note: "Cool stone and navy in the ui-polish lane. Three type sizes, no nested cards, and the filmstrip as plain thumbnails under the canvas.",
    createdAt: "2026-12-14T14:20:00Z",
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }],
  },
  {
    id: "look-h-condition-report",
    html: "gauntlet-impeccable.html",
    pngBase: "gauntlet-impeccable",
    title: "Condition report",
    note: "Paper and stone around a marine stage in the impeccable lane. Numbered annotation markers map the stage, the crops and the inspector list.",
    createdAt: "2026-12-14T14:30:00Z",
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }],
  },
  {
    id: "look-i-forest",
    html: "gauntlet-gemini.html",
    pngBase: "gauntlet-gemini",
    title: "Forest rail",
    note: "Forest rail over silver and paper in the gemini-frontend-design lane. The workspace is the first screen, with one segmented stage control and a lineage strip.",
    createdAt: "2026-12-14T14:40:00Z",
    sizes: [DESKTOP, { width: 1280, height: 800, suffix: "-laptop" }],
  },
];

const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  for (const concept of CONCEPTS) {
    const dir = join(TARGET, concept.id);
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });

    for (let index = 1; index <= 3; index += 1) {
      await copyFile(join(SOURCE_RUNS, `lh-00${index}`, "lighthouse.png"), join(dir, `lh-00${index}.png`));
    }
    await copyFile(join(CONCEPTS_DIR, concept.html), join(dir, concept.html));

    const first = concept.sizes[0];
    const page = await browser.newPage({ viewport: { width: first.width, height: first.height }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(join(dir, concept.html)).href, { waitUntil: "networkidle" });

    const files: Record<string, unknown>[] = [];
    for (const [index, size] of concept.sizes.entries()) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.waitForTimeout(250);
      const path = `${concept.pngBase}${size.suffix}.png`;
      await page.screenshot({ path: join(dir, path) });
      files.push({
        path,
        role: index === 0 ? "primary" : "view",
        mediaType: "image/png",
        width: size.width,
        height: size.height,
      });
    }
    await page.close();

    const primary = files[0].path as string;
    await sharp(join(dir, primary)).resize(320, 200).png().toFile(join(dir, "thumb.png"));
    files.push({ path: "thumb.png", role: "preview", mediaType: "image/png", width: 320, height: 200 });
    files.push({ path: concept.html, role: "source", mediaType: "text/html" });

    const manifest = {
      schema: "mockup/run@1",
      assetId: "studio-look",
      assetType: "ui",
      generationId: concept.id,
      parentGeneration: concept.parent ?? null,
      addresses: concept.addresses ?? [],
      prompt: "Three structural directions for the Mockup Studio workspace",
      model: "hand-built-prototype",
      parameters: { concept: concept.title },
      createdAt: concept.createdAt,
      notes: concept.note,
      files,
    };
    await writeFile(join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`emitted ${concept.id} (${files.length} files) at ${dir}`);
  }
} finally {
  await browser.close();
}