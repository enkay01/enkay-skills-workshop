import { existsSync } from "node:fs";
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
const WIDTH = 1440;
const HEIGHT = 900;

interface Concept {
  id: string;
  html: string;
  png: string;
  title: string;
  note: string;
  createdAt: string;
}

const CONCEPTS: Concept[] = [
  {
    id: "look-a",
    html: "concept-a-light-table.html",
    png: "concept-a.png",
    title: "Light table",
    note: "Artifact-first: asset rail, full-bleed stage, generation filmstrip, review inspector.",
    createdAt: "2026-12-14T11:00:00Z",
  },
  {
    id: "look-b",
    html: "concept-b-contact-wall.html",
    png: "concept-b.png",
    title: "Contact wall",
    note: "Wall-first: a dense grid of candidates, numbered annotation pins, one detail rail.",
    createdAt: "2026-12-14T11:10:00Z",
  },
  {
    id: "look-c",
    html: "concept-c-review-queue.html",
    png: "concept-c.png",
    title: "Review queue",
    note: "Queue-first: one artifact at a time, a ticket queue, and a composer that is always ready.",
    createdAt: "2026-12-14T11:20:00Z",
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

    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(join(dir, concept.html)).href, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(dir, concept.png) });
    await page.close();

    await sharp(join(dir, concept.png)).resize(320, 200).png().toFile(join(dir, "thumb.png"));

    const manifest = {
      schema: "mockup/run@1",
      assetId: "studio-look",
      assetType: "ui",
      generationId: concept.id,
      parentGeneration: null,
      addresses: [],
      prompt: "Three structural directions for the Mockup Studio workspace",
      model: "hand-built-prototype",
      parameters: { concept: concept.title },
      createdAt: concept.createdAt,
      notes: `Concept ${concept.id.slice(-1).toUpperCase()}: ${concept.note}`,
      files: [
        { path: concept.png, role: "primary", mediaType: "image/png", width: WIDTH, height: HEIGHT },
        { path: "thumb.png", role: "preview", mediaType: "image/png", width: 320, height: 200 },
        { path: concept.html, role: "source", mediaType: "text/html" },
      ],
    };
    await writeFile(join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
    console.log(`emitted ${concept.id} at ${dir}`);
  }
} finally {
  await browser.close();
}