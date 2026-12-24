import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PacketSchema } from "../protocol";
import { ProjectStore } from "./project";
import { revisePacket, writePacket } from "./packet";
import { ReviewStore } from "./storage";

const roots: string[] = [];

async function setup() {
  const root = await mkdtemp(join(tmpdir(), "mockup-packet-"));
  roots.push(root);
  const bundle = join(root, "runs", "hero", "hero-001");
  await mkdir(bundle, { recursive: true });
  await writeFile(join(bundle, "hero.png"), "fake image bytes");
  await writeFile(
    join(bundle, "manifest.json"),
    JSON.stringify({
      schema: "mockup/run@1",
      assetId: "hero",
      assetType: "image",
      generationId: "hero-001",
      prompt: "a hero portrait",
      model: "test-model",
      parameters: { seed: 7 },
      createdAt: "2026-12-14T09:00:00Z",
      files: [{ path: "hero.png", role: "primary", mediaType: "image/png", width: 100, height: 100 }],
    }),
  );
  const project = await ProjectStore.open(root);
  const reviews = new ReviewStore(join(root, ".mockup"), root);
  return { root, project, reviews };
}

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

describe("packet export and revise", () => {
  it("exports a packet with the annotation, crop and instruction", async () => {
    const { root, project, reviews } = await setup();
    const review = await reviews.create("hero");
    const annotation = await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: {
        kind: "2d",
        file: "hero.png",
        rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
        sourceSize: { width: 100, height: 100 },
      },
      note: "The eyes are too far apart.",
      severity: "major",
    });
    const cropAbs = reviews.cropAbs(review.id, annotation.id);
    await mkdir(join(root, ".mockup", "crops", review.id), { recursive: true });
    await writeFile(cropAbs, "fake crop");
    await reviews.setCrop(review.id, annotation.id, reviews.relativeCropPath(review.id, annotation.id));

    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    const raw = JSON.parse(await readFile(join(written.dir, "packet.json"), "utf8"));
    const packet = PacketSchema.parse(raw);
    expect(packet.annotations).toHaveLength(1);
    expect(packet.annotations[0].cropPath).toBe(`crops/${annotation.id}.png`);
    expect(packet.generations[0].prompt).toBe("a hero portrait");
    const summary = await readFile(join(written.dir, "summary.md"), "utf8");
    expect(summary).toContain("The eyes are too far apart.");
    const instruction = await readFile(join(written.dir, "instruction.md"), "utf8");
    expect(instruction).toContain(annotation.id);
    expect(instruction).toContain("Leave every unannotated region unchanged.");
    await project.close();
  });

  it("turns a packet into a brief and a manifest template", async () => {
    const { root, project, reviews } = await setup();
    const review = await reviews.create("hero");
    const annotation = await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: {
        kind: "2d",
        file: "hero.png",
        rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
        sourceSize: { width: 100, height: 100 },
      },
      note: "Warmer light on the face.",
      severity: "minor",
    });
    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    const revised = await revisePacket(join(written.dir, "packet.json"), join(root, "next-run"));
    expect(revised.primary.generationId).toBe("hero-001");
    expect(revised.primary.brief).toContain(annotation.id);
    expect(revised.primary.brief).toContain("Warmer light on the face.");
    expect(revised.primary.template.parentGeneration).toBe("hero-001");
    expect(revised.primary.template.addresses).toEqual([annotation.id]);
    expect(revised.primary.template.prompt).toBe("a hero portrait");
    expect(revised.primary.template.parameters).toEqual({ seed: 7 });
    await project.close();
  });

  it("lists keep annotations under Preserve instead of the task list", async () => {
    const { root, project, reviews } = await setup();
    const review = await reviews.create("hero");
    await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: { kind: "2d", file: "hero.png", rect: { x: 0.1, y: 0.2, w: 0.2, h: 0.2 }, sourceSize: { width: 100, height: 100 } },
      note: "The hands read well.",
      severity: "minor",
      kind: "keep",
    });
    await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: { kind: "2d", file: "hero.png", rect: { x: 0.5, y: 0.5, w: 0.2, h: 0.2 }, sourceSize: { width: 100, height: 100 } },
      note: "The eyes are too far apart.",
      severity: "major",
      kind: "issue",
    });
    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    const instruction = await readFile(join(written.dir, "instruction.md"), "utf8");
    expect(instruction).toContain("## Preserve");
    expect(instruction).toContain("The hands read well.");
    expect(instruction).toContain("The eyes are too far apart.");
    expect(instruction.indexOf("## Preserve")).toBeLessThan(instruction.indexOf("## Tasks"));
    await project.close();
  });

  it("deletes an annotation from a review", async () => {
    const { project, reviews } = await setup();
    const review = await reviews.create("hero");
    const annotation = await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: {
        kind: "2d",
        file: "hero.png",
        rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
        sourceSize: { width: 100, height: 100 },
      },
      note: "Stray drag.",
      severity: "minor",
    });
    const updated = await reviews.deleteAnnotation(review.id, annotation.id);
    expect(updated.annotations).toHaveLength(0);
    await expect(reviews.deleteAnnotation(review.id, annotation.id)).rejects.toThrow(/not found/);
    await project.close();
  });

  it("refuses to revise a packet with no open annotations", async () => {
    const { root, project, reviews } = await setup();
    const review = await reviews.create("hero");
    const annotation = await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: {
        kind: "view",
        file: "hero.png",
        rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.4 },
      },
      note: "Too dark.",
      severity: "blocker",
    });
    await reviews.updateAnnotation(review.id, annotation.id, { status: "rejected" });
    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    await expect(revisePacket(join(written.dir, "packet.json"), join(root, "next-run"))).rejects.toThrow(/No open annotations/);
    await project.close();
  });

  it("writes DOM selector metadata into packet, summary and brief", async () => {
    const { root, project, reviews } = await setup();
    const review = await reviews.create("hero");
    const annotation = await reviews.addAnnotation(review.id, {
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: {
        kind: "dom",
        file: "hero.png",
        rect: { x: 0.1, y: 0.2, w: 0.3, h: 0.2 },
        selector: "button.primary",
        tag: "button",
        text: "Export",
        viewport: { width: 768, height: 600 },
        computed: { display: "inline-flex", position: "static" },
      },
      note: "Move to sticky footer.",
      severity: "major",
    });
    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    const summary = await readFile(join(written.dir, "summary.md"), "utf8");
    expect(summary).toContain("button.primary");
    expect(summary).toContain('(button) "Export"');
    const instruction = await readFile(join(written.dir, "instruction.md"), "utf8");
    expect(instruction).toContain("Element: `button.primary` (button)");
    const revised = await revisePacket(join(written.dir, "packet.json"), join(root, "next-run"));
    expect(revised.primary.brief).toContain("button.primary");
    expect(revised.primary.brief).toContain(annotation.id);
    await project.close();
  });

  it("submits a general note for the latest generation without any annotations", async () => {
    const { root, project, reviews } = await setup();
    const review = await reviews.create("hero");
    await reviews.setGeneralNote(review.id, "The whole layout feels cramped; try a two-column grid.");
    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    expect(written.packet.generations.map((item) => item.generationId)).toEqual(["hero-001"]);
    const revised = await revisePacket(join(written.dir, "packet.json"), join(root, "next-run"));
    expect(revised.briefs).toHaveLength(1);
    expect(revised.primary.brief).toContain("two-column grid");
    expect(revised.primary.brief).toContain("hero-001");
    await project.close();
  });

  it("produces a brief for every generation that has open annotations", async () => {
    const { root, project, reviews } = await setup();
    const bundle = join(root, "runs", "hero", "hero-002");
    await mkdir(bundle, { recursive: true });
    await writeFile(join(bundle, "hero.png"), "fake image bytes");
    await writeFile(
      join(bundle, "manifest.json"),
      JSON.stringify({
        schema: "mockup/run@1",
        assetId: "hero",
        assetType: "image",
        generationId: "hero-002",
        parentGeneration: "hero-001",
        createdAt: "2026-12-14T09:05:00Z",
        files: [{ path: "hero.png", role: "primary", mediaType: "image/png", width: 100, height: 100 }],
      }),
    );
    await project.scan();
    const review = await reviews.create("hero");
    for (const generationId of ["hero-001", "hero-002"]) {
      await reviews.addAnnotation(review.id, {
        assetId: "hero",
        generationId,
        file: "hero.png",
        anchor: { kind: "2d", file: "hero.png", rect: { x: 0.1, y: 0.2, w: 0.2, h: 0.2 }, sourceSize: { width: 100, height: 100 } },
        note: `Fix ${generationId}.`,
        severity: "major",
      });
    }
    const stored = await reviews.getOrThrow(review.id);
    const written = await writePacket(project, stored, join(root, "packet"));
    const revised = await revisePacket(join(written.dir, "packet.json"), join(root, "next-run"));
    expect(revised.briefs.map((brief) => brief.generationId).sort()).toEqual(["hero-001", "hero-002"]);
    await project.close();
  });

  it("fails clearly when a general-note packet has no generations to revise", async () => {
    const { root } = await setup();
    const packetPath = join(root, "empty-packet.json");
    await writeFile(
      packetPath,
      JSON.stringify({
        schema: "mockup/packet@1",
        review: {
          id: "rev_1",
          assetId: "hero",
          title: "hero review",
          generalNote: "Try a two-column grid.",
          createdAt: "2026-12-14T09:00:00Z",
          updatedAt: "2026-12-14T09:00:00Z",
        },
        project: { name: "test" },
        generations: [],
        annotations: [],
        summaryPath: "summary.md",
        instructionPath: "instruction.md",
      }),
    );
    await expect(revisePacket(packetPath, join(root, "next-run"))).rejects.toThrow(/no generations/i);
  });
});