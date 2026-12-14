import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer } from "../../../src/server";
import type { Annotation, AssetSummary, Review } from "../../../src/protocol";
import { emitDemo, HEIGHT, LIGHTHOUSE_ASSET, WIDTH } from "./emit";
import { reviseFromPacket } from "./revise";
import { maskedDiff } from "./verify";

const keep = process.argv.includes("--keep");
const root = await mkdtemp(join(tmpdir(), "mockup-accept-"));
const running = await startServer({ projectRoot: root, port: 0 });
const base = running.url;
let passes = 0;

function pass(message: string): void {
  passes += 1;
  console.log(`PASS ${message}`);
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${method} ${path} failed: ${response.status} ${await response.text()}`);
  return (await response.json()) as T;
}

async function waitFor<T>(read: () => Promise<T | undefined>, label: string, timeout = 15000): Promise<T> {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await read();
    if (value) return value;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Timed out waiting for ${label}`);
}

try {
  await emitDemo({ root });

  const asset = await waitFor(async () => {
    const assets = await request<AssetSummary[]>("GET", "/api/assets");
    const found = assets.find((item) => item.assetId === LIGHTHOUSE_ASSET);
    return found && found.generations.length >= 3 ? found : undefined;
  }, "three lighthouse generations");
  assert.equal(asset.generations.length, 3);
  pass("three generations discovered by the watcher, no manual import");

  const assets = await request<AssetSummary[]>("GET", "/api/assets");
  const uiAsset = assets.find((item) => item.assetType === "ui");
  assert.ok(uiAsset, "expected the UI demo asset");
  const uiGeneration = uiAsset.generations[0];
  const uiFile = uiGeneration.files[0];
  const htmlResponse = await fetch(
    `${base}/files/${encodeURIComponent(uiGeneration.generationId)}/${uiFile.path.split("/").map(encodeURIComponent).join("/")}`,
  );
  assert.ok(htmlResponse.ok, "expected the HTML mockup to be served");
  assert.ok(
    (htmlResponse.headers.get("content-security-policy") ?? "").includes("sandbox"),
    "expected a sandbox CSP on HTML",
  );
  pass("HTML mockups are served with a sandbox CSP");

  const review = await request<Review>("POST", "/api/reviews", { assetId: LIGHTHOUSE_ASSET });
  const generationId = asset.generations[asset.generations.length - 1].generationId;

  const sky = { x: 0.08, y: 0.1, w: 0.34, h: 0.16 };
  const beam = { x: 0.56, y: 0.3, w: 0.3, h: 0.14 };
  const first = await request<{ annotation: Annotation }>("POST", `/api/reviews/${review.id}/annotations`, {
    generationId,
    file: "lighthouse.png",
    anchor: { kind: "2d", file: "lighthouse.png", rect: sky, sourceSize: { width: WIDTH, height: HEIGHT } },
    note: "The sky band is too cold and green.",
    severity: "major",
  });
  const second = await request<{ annotation: Annotation }>("POST", `/api/reviews/${review.id}/annotations`, {
    generationId,
    file: "lighthouse.png",
    anchor: { kind: "2d", file: "lighthouse.png", rect: beam, sourceSize: { width: WIDTH, height: HEIGHT } },
    note: "The lighthouse beam is too faint.",
    severity: "major",
  });
  assert.ok(first.annotation.cropPath);
  assert.ok(second.annotation.cropPath);
  pass("two regions annotated, both with automatic crops");

  const exported = await request<{ dir: string; annotationCount: number }>(
    "POST",
    `/api/reviews/${review.id}/export`,
    {},
  );
  assert.equal(exported.annotationCount, 2);
  assert.ok(existsSync(join(exported.dir, "packet.json")));
  assert.ok(existsSync(join(exported.dir, "summary.md")));
  assert.ok(existsSync(join(exported.dir, "instruction.md")));
  assert.ok(existsSync(join(exported.dir, "crops", `${first.annotation.id}.png`)));
  assert.ok(existsSync(join(exported.dir, "crops", `${second.annotation.id}.png`)));
  pass("packet exported with JSON, summary, instruction and both crops");

  const revised = await request<{ primary: { brief: string; templatePath: string } }>(
    "POST",
    `/api/reviews/${review.id}/revise`,
    {},
  );
  assert.ok(revised.primary.brief.includes(first.annotation.id));
  assert.ok(revised.primary.brief.includes(second.annotation.id));
  assert.ok(existsSync(revised.primary.templatePath));
  pass("next brief names both annotations and writes a manifest template");

  const revision = await reviseFromPacket(join(exported.dir, "packet.json"), { root, generationId: "lh-004" });
  const revisionSummary = await waitFor(async () => {
    const assets = await request<AssetSummary[]>("GET", "/api/assets");
    return assets
      .find((item) => item.assetId === LIGHTHOUSE_ASSET)
      ?.generations.find((item) => item.generationId === "lh-004");
  }, "lh-004");
  pass("revision discovered by the studio");

  assert.equal(revisionSummary.parentGeneration, generationId);
  assert.ok(revisionSummary.addresses.includes(first.annotation.id));
  assert.ok(revisionSummary.addresses.includes(second.annotation.id));
  pass("revision declares its parent and both annotations it addresses");

  const diff = await maskedDiff(
    join(root, "runs", LIGHTHOUSE_ASSET, generationId, "lighthouse.png"),
    revision.primary,
    [sky, beam],
  );
  assert.equal(diff.outsideChanged, 0, `expected 0 changed pixels outside the masks, got ${diff.outsideChanged}`);
  assert.ok(diff.insideChanged > 0, "expected changes inside the masks");
  pass(`masked diff: ${diff.insideChanged} changed inside, 0 outside`);

  for (const annotation of [first.annotation, second.annotation]) {
    await request("PATCH", `/api/reviews/${review.id}/annotations/${annotation.id}`, {
      status: "accepted",
      addressedByGeneration: "lh-004",
    });
  }
  const finalReview = await request<Review>("GET", `/api/reviews/${review.id}`);
  assert.ok(finalReview.annotations.every((annotation) => annotation.status === "accepted"));
  pass("both annotations marked accepted");

  console.log(`\nAcceptance check passed: ${passes} checks.`);
} finally {
  await running.state.project?.close();
  await new Promise<void>((resolve) => running.server.close(() => resolve()));
  if (keep) console.log(`Kept ${root}`);
  else await rm(root, { recursive: true, force: true });
}