import { describe, expect, it } from "vitest";
import { AnnotationSchema, RectSchema, rectFromPoints, RunManifestSchema, RUN_SCHEMA } from "./index";

describe("AnnotationSchema", () => {
  it("defaults the annotation kind to issue", () => {
    const parsed = AnnotationSchema.parse({
      id: "ann_1",
      assetId: "hero",
      generationId: "hero-001",
      file: "hero.png",
      anchor: { kind: "2d", file: "hero.png", rect: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 }, sourceSize: { width: 10, height: 10 } },
      cropPath: null,
      note: "The eyes are off.",
      severity: "major",
      status: "open",
      createdAt: "2026-12-14T09:00:00Z",
    });
    expect(parsed.kind).toBe("issue");
  });
});

const manifest = {
  schema: RUN_SCHEMA,
  assetId: "hero",
  assetType: "image",
  generationId: "hero-001",
  createdAt: "2026-12-14T09:00:00Z",
  files: [{ path: "hero.png", role: "primary", mediaType: "image/png" }],
};

describe("RunManifestSchema", () => {
  it("accepts a valid manifest", () => {
    expect(RunManifestSchema.safeParse(manifest).success).toBe(true);
  });

  it("defaults addresses and parameters", () => {
    const parsed = RunManifestSchema.parse(manifest);
    expect(parsed.addresses).toEqual([]);
    expect(parsed.parameters).toEqual({});
  });

  it("rejects an unsupported schema", () => {
    expect(RunManifestSchema.safeParse({ ...manifest, schema: "other/run@1" }).success).toBe(false);
  });

  it("rejects a manifest without files", () => {
    expect(RunManifestSchema.safeParse({ ...manifest, files: [] }).success).toBe(false);
  });

  it("rejects a bad timestamp", () => {
    expect(RunManifestSchema.safeParse({ ...manifest, createdAt: "yesterday" }).success).toBe(false);
  });
});

describe("RectSchema", () => {
  it("accepts a normalized rect", () => {
    expect(RectSchema.safeParse({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 }).success).toBe(true);
  });

  it("rejects a rect outside the unit square", () => {
    expect(RectSchema.safeParse({ x: 0.8, y: 0.2, w: 0.3, h: 0.4 }).success).toBe(false);
  });

  it("rejects a zero-size rect", () => {
    expect(RectSchema.safeParse({ x: 0.1, y: 0.2, w: 0, h: 0.4 }).success).toBe(false);
  });
});

describe("rectFromPoints", () => {
  it("normalizes a reversed drag", () => {
    const rect = rectFromPoints(0.8, 0.9, 0.2, 0.1);
    expect(rect.x).toBeCloseTo(0.2);
    expect(rect.y).toBeCloseTo(0.1);
    expect(rect.w).toBeCloseTo(0.6);
    expect(rect.h).toBeCloseTo(0.8);
  });

  it("clamps points outside the box", () => {
    expect(rectFromPoints(-0.2, -0.1, 1.4, 1.2)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });
});