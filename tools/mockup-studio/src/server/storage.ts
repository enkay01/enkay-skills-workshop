import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import {
  makeId,
  ReviewSchema,
  type Annotation,
  type AnnotationKind,
  type Anchor,
  type Review,
  type Severity,
} from "../protocol";

function now(): string {
  return new Date().toISOString();
}

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

async function writeJsonAtomic(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  await rename(tmp, path);
}

export interface AnnotationInput {
  assetId: string;
  generationId: string;
  file: string;
  anchor: Anchor;
  note: string;
  severity: Severity;
  kind?: AnnotationKind;
}

export interface AnnotationPatch {
  note?: string;
  severity?: Severity;
  kind?: AnnotationKind;
  status?: Annotation["status"];
  anchor?: Anchor;
  addressedByGeneration?: string | null;
  resolutionNote?: string | null;
}

function migrate(raw: unknown): unknown {
  const review = raw as { annotations?: { status?: string }[] } | null;
  if (review && Array.isArray(review.annotations)) {
    for (const annotation of review.annotations) {
      if (annotation.status === "addressed") annotation.status = "accepted";
    }
  }
  return raw;
}

export class ReviewStore {
  constructor(
    private readonly mockupDir: string,
    private readonly projectRoot: string,
  ) {}

  get reviewsDir(): string {
    return join(this.mockupDir, "reviews");
  }

  cropAbs(reviewId: string, annotationId: string): string {
    return join(this.mockupDir, "crops", reviewId, `${annotationId}.png`);
  }

  relativeCropPath(reviewId: string, annotationId: string): string {
    return toPosix(relative(this.projectRoot, this.cropAbs(reviewId, annotationId)));
  }

  private reviewPath(id: string): string {
    return join(this.reviewsDir, `${id}.json`);
  }

  async list(): Promise<Review[]> {
    let names: string[] = [];
    try {
      names = await readdir(this.reviewsDir);
    } catch {
      return [];
    }
    const reviews: Review[] = [];
    for (const name of names) {
      if (!name.endsWith(".json")) continue;
      try {
        const raw = migrate(JSON.parse(await readFile(join(this.reviewsDir, name), "utf8")));
        const parsed = ReviewSchema.safeParse(raw);
        if (parsed.success) reviews.push(parsed.data);
        else console.warn(`Skipping invalid review ${name}: ${parsed.error.message}`);
      } catch (error) {
        console.warn(`Skipping unreadable review ${name}: ${String(error)}`);
      }
    }
    return reviews.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async get(id: string): Promise<Review | null> {
    try {
      const raw = migrate(JSON.parse(await readFile(this.reviewPath(id), "utf8")));
      return ReviewSchema.parse(raw);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async getOrThrow(id: string): Promise<Review> {
    const review = await this.get(id);
    if (!review) throw new Error(`Review not found: ${id}`);
    return review;
  }

  async save(review: Review): Promise<Review> {
    review.updatedAt = now();
    await writeJsonAtomic(this.reviewPath(review.id), review);
    return review;
  }

  async create(assetId: string, title?: string): Promise<Review> {
    const stamp = now();
    const review: Review = {
      id: makeId("rev"),
      assetId,
      title: title?.trim() || `${assetId} review`,
      generalNote: "",
      createdAt: stamp,
      updatedAt: stamp,
      annotations: [],
    };
    await writeJsonAtomic(this.reviewPath(review.id), review);
    return review;
  }

  async ensureForAsset(assetId: string, title?: string): Promise<Review> {
    const existing = (await this.list()).find((review) => review.assetId === assetId);
    return existing ?? this.create(assetId, title);
  }

  async rename(id: string, title: string): Promise<Review> {
    const review = await this.getOrThrow(id);
    review.title = title.trim() || review.title;
    return this.save(review);
  }

  async setGeneralNote(id: string, generalNote: string): Promise<Review> {
    const review = await this.getOrThrow(id);
    review.generalNote = generalNote;
    return this.save(review);
  }

  async addAnnotation(reviewId: string, input: AnnotationInput): Promise<Annotation> {
    const review = await this.getOrThrow(reviewId);
    const annotation: Annotation = {
      id: makeId("ann"),
      assetId: input.assetId,
      generationId: input.generationId,
      file: input.file,
      anchor: input.anchor,
      cropPath: null,
      note: input.note,
      severity: input.severity,
      kind: input.kind ?? "issue",
      status: "open",
      createdAt: now(),
      addressedByGeneration: null,
      resolutionNote: null,
    };
    review.annotations.push(annotation);
    await this.save(review);
    return annotation;
  }

  async updateAnnotation(reviewId: string, annotationId: string, patch: AnnotationPatch): Promise<Annotation> {
    const review = await this.getOrThrow(reviewId);
    const annotation = review.annotations.find((item) => item.id === annotationId);
    if (!annotation) throw new Error(`Annotation not found: ${annotationId}`);
    if (patch.note !== undefined) annotation.note = patch.note;
    if (patch.severity !== undefined) annotation.severity = patch.severity;
    if (patch.kind !== undefined) annotation.kind = patch.kind;
    if (patch.anchor !== undefined) annotation.anchor = patch.anchor;
    if (patch.status !== undefined) annotation.status = patch.status;
    if (patch.addressedByGeneration !== undefined) annotation.addressedByGeneration = patch.addressedByGeneration;
    if (patch.resolutionNote !== undefined) annotation.resolutionNote = patch.resolutionNote;
    await this.save(review);
    return annotation;
  }

  async deleteAnnotation(reviewId: string, annotationId: string): Promise<Review> {
    const review = await this.getOrThrow(reviewId);
    const index = review.annotations.findIndex((item) => item.id === annotationId);
    if (index === -1) throw new Error(`Annotation not found: ${annotationId}`);
    review.annotations.splice(index, 1);
    return this.save(review);
  }

  async setCrop(reviewId: string, annotationId: string, cropPath: string): Promise<void> {
    const review = await this.getOrThrow(reviewId);
    const annotation = review.annotations.find((item) => item.id === annotationId);
    if (!annotation) throw new Error(`Annotation not found: ${annotationId}`);
    annotation.cropPath = cropPath;
    await this.save(review);
  }

  async saveCrop(reviewId: string, annotationId: string, data: Buffer): Promise<string> {
    const abs = this.cropAbs(reviewId, annotationId);
    await mkdir(dirname(abs), { recursive: true });
    await writeFile(abs, data);
    const rel = this.relativeCropPath(reviewId, annotationId);
    await this.setCrop(reviewId, annotationId, rel);
    return rel;
  }
}