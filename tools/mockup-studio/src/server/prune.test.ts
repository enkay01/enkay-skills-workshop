import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ProjectStore } from "./project";
import { PruneConflictError, pruneGenerations } from "./prune";
import { ReviewStore } from "./storage";

const roots: string[] = [];

async function makeProject(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "mockup-prune-"));
  roots.push(root);
  return root;
}

async function writeBundle(
  root: string,
  assetId: string,
  generationId: string,
  extra: Record<string, unknown> = {},
): Promise<string> {
  const dir = join(root, "runs", assetId, generationId);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "out.png"), "png-bytes");
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify(
      {
        schema: "mockup/run@1",
        assetId,
        assetType: "image",
        generationId,
        createdAt: "2026-12-14T09:00:00Z",
        files: [{ path: "out.png", role: "primary", mediaType: "image/png" }],
        ...extra,
      },
      null,
      2,
    ),
  );
  return dir;
}

async function writeExport(root: string, name: string, generationIds: string[]): Promise<string> {
  const dir = join(root, ".mockup", "exports", name);
  await mkdir(join(dir, "crops"), { recursive: true });
  await writeFile(
    join(dir, "packet.json"),
    JSON.stringify({ schema: "mockup/packet@1", generations: generationIds.map((generationId) => ({ generationId })) }),
  );
  await writeFile(join(dir, "instruction.md"), "brief");
  return dir;
}

async function open(root: string): Promise<{ project: ProjectStore; reviews: ReviewStore }> {
  const project = await ProjectStore.open(root);
  return { project, reviews: new ReviewStore(join(project.root, ".mockup"), project.root) };
}

async function annotate(
  reviews: ReviewStore,
  reviewId: string,
  generationId: string,
  options: { crop?: boolean } = {},
): Promise<string> {
  const annotation = await reviews.addAnnotation(reviewId, {
    assetId: "hero",
    generationId,
    file: "out.png",
    anchor: { kind: "2d", file: "out.png", rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, sourceSize: { width: 10, height: 10 } },
    note: "note on " + generationId,
    severity: "major",
    kind: "issue",
  });
  if (options.crop) {
    await reviews.saveCrop(reviewId, annotation.id, Buffer.from("crop"));
    await reviews.setCrop(reviewId, annotation.id, reviews.relativeCropPath(reviewId, annotation.id));
  }
  return annotation.id;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("pruneGenerations", () => {
  it("deletes a leaf bundle and leaves its siblings alone", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    await writeBundle(root, "hero", "hero-002");
    const { project, reviews } = await open(root);

    const report = await pruneGenerations(project, reviews, ["hero-001"]);

    expect(report.removed).toEqual(["hero-001"]);
    expect(report.dryRun).toBe(false);
    expect(report.bytesFreed).toBeGreaterThan(0);
    expect(existsSync(join(root, "runs", "hero", "hero-001"))).toBe(false);
    expect(existsSync(join(root, "runs", "hero", "hero-002"))).toBe(true);
    await project.scan();
    expect(project.assetSummaries()[0].generations.map((g) => g.generationId)).toEqual(["hero-002"]);
    await project.close();
  });

  it("refuses to orphan later generations without cascade, and removes them with it", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    await writeBundle(root, "hero", "hero-002", { parentGeneration: "hero-001" });
    await writeBundle(root, "hero", "hero-003", { parentGeneration: "hero-002" });
    await writeBundle(root, "hero", "hero-004", { parentGeneration: "hero-003" });
    const { project, reviews } = await open(root);

    await expect(pruneGenerations(project, reviews, ["hero-002"])).rejects.toBeInstanceOf(PruneConflictError);
    expect(existsSync(join(root, "runs", "hero", "hero-002"))).toBe(true);

    const report = await pruneGenerations(project, reviews, ["hero-002"], { cascade: true });
    expect(report.removed).toEqual(["hero-002", "hero-003", "hero-004"]);
    expect(existsSync(join(root, "runs", "hero", "hero-002"))).toBe(false);
    expect(existsSync(join(root, "runs", "hero", "hero-003"))).toBe(false);
    expect(existsSync(join(root, "runs", "hero", "hero-004"))).toBe(false);
    expect(existsSync(join(root, "runs", "hero", "hero-001"))).toBe(true);
    await project.close();
  });

  it("removes annotations and crops on removed generations and clears links to them", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    await writeBundle(root, "hero", "hero-002");
    const { project, reviews } = await open(root);
    const review = await reviews.create("hero");
    const onRemoved = await annotate(reviews, review.id, "hero-001", { crop: true });
    const onKept = await annotate(reviews, review.id, "hero-002", { crop: true });
    await reviews.updateAnnotation(review.id, onKept, { status: "accepted", addressedByGeneration: "hero-002" });
    const linkingRemoved = await annotate(reviews, review.id, "hero-002");
    await reviews.updateAnnotation(review.id, linkingRemoved, { status: "accepted", addressedByGeneration: "hero-001" });

    const report = await pruneGenerations(project, reviews, ["hero-001"]);
    expect(report.annotationsRemoved).toEqual([onRemoved]);
    expect(report.cropsRemoved).toHaveLength(1);
    expect(report.claimsCleared).toBe(1);
    expect(existsSync(reviews.cropAbs(review.id, onRemoved))).toBe(false);

    const updated = await reviews.getOrThrow(review.id);
    expect(updated.annotations.map((a) => a.id).sort()).toEqual([onKept, linkingRemoved].sort());
    expect(updated.annotations.find((a) => a.id === onKept)?.addressedByGeneration).toBe("hero-002");
    expect(updated.annotations.find((a) => a.id === linkingRemoved)?.addressedByGeneration).toBeNull();
    expect(existsSync(reviews.cropAbs(review.id, onKept))).toBe(true);
    await project.close();
  });

  it("removes exported packets that reference a removed generation and keeps the rest", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    await writeBundle(root, "hero", "hero-002");
    const { project, reviews } = await open(root);
    const stale = await writeExport(root, "rev_a-2026", ["hero-001"]);
    const fresh = await writeExport(root, "rev_a-2027", ["hero-002"]);

    const report = await pruneGenerations(project, reviews, ["hero-001"]);
    expect(report.exportsRemoved).toEqual([stale]);
    expect(existsSync(stale)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
    await project.close();
  });

  it("keeps exports when asked", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    const { project, reviews } = await open(root);
    const stale = await writeExport(root, "rev_a-2026", ["hero-001"]);

    const report = await pruneGenerations(project, reviews, ["hero-001"], { keepExports: true });
    expect(report.exportsRemoved).toEqual([stale]);
    expect(existsSync(stale)).toBe(true);
    await project.close();
  });

  it("changes nothing on a dry run", async () => {
    const root = await makeProject();
    const dir = await writeBundle(root, "hero", "hero-001");
    const { project, reviews } = await open(root);
    const review = await reviews.create("hero");
    const annotation = await annotate(reviews, review.id, "hero-001", { crop: true });
    const exported = await writeExport(root, "rev_a-2026", ["hero-001"]);

    const report = await pruneGenerations(project, reviews, ["hero-001"], { dryRun: true });
    expect(report.dryRun).toBe(true);
    expect(report.removed).toEqual(["hero-001"]);
    expect(report.annotationsRemoved).toEqual([annotation]);
    expect(report.exportsRemoved).toEqual([exported]);
    expect(existsSync(dir)).toBe(true);
    expect(existsSync(exported)).toBe(true);
    expect((await reviews.getOrThrow(review.id)).annotations).toHaveLength(1);
    await project.close();
  });

  it("removes the asset folder once its last bundle is gone", async () => {
    const root = await makeProject();
    await writeBundle(root, "solo", "solo-001");
    const { project, reviews } = await open(root);
    await pruneGenerations(project, reviews, ["solo-001"]);
    expect(existsSync(join(root, "runs", "solo"))).toBe(false);
    expect(existsSync(join(root, "runs"))).toBe(true);
    await project.close();
  });

  it("rejects unknown ids before deleting anything", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    const { project, reviews } = await open(root);
    await expect(pruneGenerations(project, reviews, ["hero-001", "nope"])).rejects.toThrow(/Unknown generation: nope/);
    expect(existsSync(join(root, "runs", "hero", "hero-001"))).toBe(true);
    await project.close();
  });

  it("does not touch an unrelated review file", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    const { project, reviews } = await open(root);
    const review = await reviews.create("hero");
    await annotate(reviews, review.id, "hero-001");
    const before = await readFile(join(root, ".mockup", "reviews", `${review.id}.json`), "utf8");
    await pruneGenerations(project, reviews, ["hero-001"], { dryRun: true });
    const after = await readFile(join(root, ".mockup", "reviews", `${review.id}.json`), "utf8");
    expect(after).toBe(before);
    await project.close();
  });
});