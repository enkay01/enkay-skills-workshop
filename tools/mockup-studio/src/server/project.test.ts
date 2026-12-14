import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ProjectStore } from "./project";

const roots: string[] = [];

async function makeProject(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "mockup-test-"));
  roots.push(root);
  return root;
}

async function writeBundle(
  root: string,
  assetId: string,
  generationId: string,
  extra: Record<string, unknown> = {},
  options: { file?: string } = {},
): Promise<string> {
  const dir = join(root, "runs", assetId, generationId);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "out.png"), "not really a png");
  await writeFile(
    join(dir, "manifest.json"),
    JSON.stringify(
      {
        schema: "mockup/run@1",
        assetId,
        assetType: "image",
        generationId,
        createdAt: "2026-12-14T09:00:00Z",
        files: [{ path: options.file ?? "out.png", role: "primary", mediaType: "image/png" }],
        ...extra,
      },
      null,
      2,
    ),
  );
  return dir;
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("ProjectStore", () => {
  it("groups generations by asset and computes rounds from lineage", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    await writeBundle(root, "hero", "hero-002", { parentGeneration: "hero-001" });
    await writeBundle(root, "hero", "hero-003", { parentGeneration: "hero-002" });
    await writeBundle(root, "other", "other-001");
    const store = await ProjectStore.open(root);
    const snapshot = store.snapshot();
    expect(snapshot.assets.map((asset) => asset.assetId)).toEqual(["hero", "other"]);
    expect(snapshot.assets[0].generations.map((generation) => generation.round)).toEqual([1, 2, 3]);
    expect(snapshot.issues).toEqual([]);
    await store.close();
  });

  it("reports a duplicate generation id", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "same-id");
    await writeBundle(root, "other", "same-id");
    const store = await ProjectStore.open(root);
    expect(store.snapshot().issues.some((issue) => issue.code === "duplicate_generation")).toBe(true);
    await store.close();
  });

  it("reports an unknown parent", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-002", { parentGeneration: "hero-001" });
    const store = await ProjectStore.open(root);
    expect(store.snapshot().issues.some((issue) => issue.code === "unknown_parent")).toBe(true);
    await store.close();
  });

  it("reports a missing file", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001", {}, { file: "missing.png" });
    const store = await ProjectStore.open(root);
    expect(store.snapshot().issues.some((issue) => issue.code === "missing_file")).toBe(true);
    await store.close();
  });

  it("reports a path escape", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001", {}, { file: "../../outside.png" });
    const store = await ProjectStore.open(root);
    expect(store.snapshot().issues.some((issue) => issue.code === "path_escape")).toBe(true);
    await store.close();
  });

  it("ignores a manifest with another schema", async () => {
    const root = await makeProject();
    const dir = join(root, "runs", "hero", "hero-001");
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "manifest.json"), JSON.stringify({ schema: "other/run@1" }));
    const store = await ProjectStore.open(root);
    expect(store.snapshot().assets).toEqual([]);
    await store.close();
  });

  it("refuses to resolve a file outside the bundle", async () => {
    const root = await makeProject();
    await writeBundle(root, "hero", "hero-001");
    const store = await ProjectStore.open(root);
    expect(store.resolveFile("hero-001", "out.png")).toBeTruthy();
    expect(store.resolveFile("hero-001", "../other/out.png")).toBeNull();
    expect(store.resolveFile("hero-001", "../../../../etc/passwd")).toBeNull();
    await store.close();
  });
});