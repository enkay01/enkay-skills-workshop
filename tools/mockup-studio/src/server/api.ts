import { existsSync } from "node:fs";
import { readFile, stat, unlink } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve, sep } from "node:path";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { z } from "zod";
import {
  AnchorSchema,
  AnnotationKindSchema,
  AnnotationStatusSchema,
  SeveritySchema,
  type Review,
} from "../protocol";
import { cropSource } from "./crop";
import { mimeFor } from "./mime";
import { INSPECTOR_SCRIPT } from "./inspector";
import { defaultExportDir, revisePacket, writePacket } from "./packet";
import { ProjectStore } from "./project";
import { PruneConflictError, pruneGenerations } from "./prune";
import { ReviewStore } from "./storage";
import { latestSubmission, submitReview, waitForSubmission } from "./submissions";

export type Subscriber = (event: string, data: unknown) => void;

const require = createRequire(import.meta.url);
let htmlToImageSource: string | null = null;

async function loadHtmlToImageScript(): Promise<string> {
  if (htmlToImageSource !== null) return htmlToImageSource;
  try {
    const scriptPath = require.resolve("html-to-image/dist/html-to-image.js");
    htmlToImageSource = await readFile(scriptPath, "utf8");
  } catch {
    htmlToImageSource = "";
  }
  return htmlToImageSource;
}

export interface ServerState {
  project: ProjectStore | null;
  reviews: ReviewStore | null;
  subscribers: Set<Subscriber>;
}

export function createState(): ServerState {
  return { project: null, reviews: null, subscribers: new Set() };
}

export function broadcast(state: ServerState, event: string, data: unknown): void {
  for (const subscriber of state.subscribers) {
    try {
      subscriber(event, data);
    } catch {
      // A closed SSE stream is removed by its abort handler.
    }
  }
}

export async function openProject(state: ServerState, rootInput: string): Promise<ProjectStore> {
  const root = resolve(rootInput);
  const project = await ProjectStore.open(root);
  const reviews = new ReviewStore(join(project.root, ".mockup"), project.root);
  if (state.project) await state.project.close();
  project.watch(() => broadcast(state, "bundles", { root: project.root }));
  state.project = project;
  state.reviews = reviews;
  return project;
}

const CreateAnnotationSchema = z.object({
  generationId: z.string().min(1),
  file: z.string().min(1),
  anchor: AnchorSchema,
  note: z.string().default(""),
  severity: SeveritySchema,
  kind: AnnotationKindSchema.default("issue"),
});

const PatchAnnotationSchema = z.object({
  note: z.string().optional(),
  severity: SeveritySchema.optional(),
  kind: AnnotationKindSchema.optional(),
  status: AnnotationStatusSchema.optional(),
  anchor: AnchorSchema.optional(),
  addressedByGeneration: z.string().nullable().optional(),
  resolutionNote: z.string().nullable().optional(),
});

const PatchReviewSchema = z.object({
  title: z.string().min(1).optional(),
  generalNote: z.string().optional(),
});

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function createApp(state: ServerState, webDist: string): Hono {
  const app = new Hono();

  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: errorMessage(error) }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true }));

  app.post("/api/project", async (c) => {
    const body = await c.req.json<{ root?: string }>().catch(() => ({}) as { root?: string });
    if (!body.root) return c.json({ error: "root is required" }, 400);
    try {
      const project = await openProject(state, body.root);
      return c.json(project.snapshot());
    } catch (error) {
      return c.json({ error: errorMessage(error) }, 400);
    }
  });

  app.get("/api/project", (c) => c.json(state.project ? state.project.snapshot() : null));

  app.get("/api/assets", (c) => c.json(state.project ? state.project.assetSummaries() : []));

  app.get("/api/events", (c) => {
    return streamSSE(c, async (stream) => {
      let closed = false;
      const subscriber: Subscriber = (event, data) => {
        if (closed) return;
        void stream
          .writeSSE({ event, data: JSON.stringify(data) })
          .catch(() => {
            closed = true;
            state.subscribers.delete(subscriber);
          });
      };
      state.subscribers.add(subscriber);
      stream.onAbort(() => {
        closed = true;
        state.subscribers.delete(subscriber);
      });
      await stream.writeSSE({ event: "hello", data: "{}" });
      while (!closed) {
        await stream.sleep(20000);
        if (closed) break;
        await stream.writeSSE({ event: "ping", data: "{}" }).catch(() => {
          closed = true;
        });
      }
    });
  });

  app.get("/api/reviews", async (c) => {
    if (!state.reviews) return c.json([]);
    const reviews = await state.reviews.list();
    const assetId = c.req.query("assetId");
    return c.json(assetId ? reviews.filter((review) => review.assetId === assetId) : reviews);
  });

  app.post("/api/reviews", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const body = await c.req.json<{ assetId?: string; title?: string }>().catch(() => ({} as { assetId?: string; title?: string }));
    if (!body.assetId) return c.json({ error: "assetId is required" }, 400);
    if (!state.project.assetSummaries().some((asset) => asset.assetId === body.assetId)) {
      return c.json({ error: `Unknown asset: ${body.assetId}` }, 404);
    }
    const review = await state.reviews.ensureForAsset(body.assetId, body.title);
    broadcast(state, "reviews", { reviewId: review.id });
    return c.json(review);
  });

  app.get("/api/reviews/:id", async (c) => {
    if (!state.reviews) return c.json({ error: "No project open" }, 400);
    const review = await state.reviews.get(c.req.param("id"));
    if (!review) return c.json({ error: "Review not found" }, 404);
    return c.json(review);
  });

  app.patch("/api/reviews/:id", async (c) => {
    if (!state.reviews) return c.json({ error: "No project open" }, 400);
    const parsed = PatchReviewSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.message }, 400);
    let review: Review | null | undefined;
    if (parsed.data.generalNote !== undefined) {
      review = await state.reviews.setGeneralNote(c.req.param("id"), parsed.data.generalNote);
    }
    if (parsed.data.title) {
      review = await state.reviews.rename(c.req.param("id"), parsed.data.title);
    }
    if (!review) review = await state.reviews.get(c.req.param("id"));
    if (!review) return c.json({ error: "Review not found" }, 404);
    broadcast(state, "reviews", { reviewId: review.id });
    return c.json(review);
  });

  app.post("/api/reviews/:id/annotations", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const reviewId = c.req.param("id");
    const parsed = CreateAnnotationSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.message }, 400);
    const body = parsed.data;
    const generation = state.project.generation(body.generationId);
    if (!generation) return c.json({ error: `Unknown generation: ${body.generationId}` }, 404);
    if (!generation.manifest.files.some((file) => file.path === body.file)) {
      return c.json({ error: `File is not part of the generation: ${body.file}` }, 400);
    }
    const review = await state.reviews.get(reviewId);
    if (!review) return c.json({ error: "Review not found" }, 404);

    const annotation = await state.reviews.addAnnotation(reviewId, {
      assetId: generation.manifest.assetId,
      generationId: body.generationId,
      file: body.file,
      anchor: body.anchor,
      note: body.note,
      severity: body.severity,
      kind: body.kind,
    });

    if (body.anchor.kind === "2d") {
      const source = state.project.resolveFile(body.generationId, body.file);
      if (source) {
        const cropPath = state.reviews.relativeCropPath(reviewId, annotation.id);
        const result = await cropSource(source, body.anchor.rect, state.reviews.cropAbs(reviewId, annotation.id)).catch(
          () => null,
        );
        if (result) await state.reviews.setCrop(reviewId, annotation.id, cropPath);
      }
    }

    const updatedReview = await state.reviews.getOrThrow(reviewId);
    const saved = updatedReview.annotations.find((item) => item.id === annotation.id) ?? annotation;
    broadcast(state, "reviews", { reviewId });
    return c.json({ annotation: saved, review: updatedReview });
  });

  app.patch("/api/reviews/:id/annotations/:annotationId", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const parsed = PatchAnnotationSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: parsed.error.message }, 400);
    const reviewId = c.req.param("id");
    const annotationId = c.req.param("annotationId");
    const annotation = await state.reviews.updateAnnotation(reviewId, annotationId, parsed.data);
    if (parsed.data.anchor?.kind === "2d") {
      const source = state.project.resolveFile(annotation.generationId, annotation.file);
      if (source) {
        const cropPath = state.reviews.relativeCropPath(reviewId, annotation.id);
        const result = await cropSource(
          source,
          parsed.data.anchor.rect,
          state.reviews.cropAbs(reviewId, annotation.id),
        ).catch(() => null);
        if (result) await state.reviews.setCrop(reviewId, annotation.id, cropPath);
      }
    }
    const updated = await state.reviews.get(reviewId);
    const saved = updated?.annotations.find((item) => item.id === annotation.id) ?? annotation;
    broadcast(state, "reviews", { reviewId });
    return c.json(saved);
  });

  app.delete("/api/reviews/:id/annotations/:annotationId", async (c) => {
    if (!state.reviews) return c.json({ error: "No project open" }, 400);
    const reviewId = c.req.param("id");
    const annotationId = c.req.param("annotationId");
    const crop = state.reviews.cropAbs(reviewId, annotationId);
    if (existsSync(crop)) await unlink(crop).catch(() => undefined);
    const review = await state.reviews.deleteAnnotation(reviewId, annotationId);
    broadcast(state, "reviews", { reviewId });
    return c.json(review);
  });

  app.post("/api/reviews/:id/annotations/:annotationId/crop", async (c) => {
    if (!state.reviews) return c.json({ error: "No project open" }, 400);
    const data = Buffer.from(await c.req.arrayBuffer());
    if (!data.length) return c.json({ error: "Empty crop" }, 400);
    if (data.length > 20 * 1024 * 1024) return c.json({ error: "Crop is larger than 20 MB" }, 413);
    const cropPath = await state.reviews.saveCrop(c.req.param("id"), c.req.param("annotationId"), data);
    broadcast(state, "reviews", { reviewId: c.req.param("id") });
    return c.json({ cropPath });
  });

  app.get("/api/crops/:reviewId/:annotationId", async (c) => {
    if (!state.reviews) return c.notFound();
    const abs = state.reviews.cropAbs(c.req.param("reviewId"), c.req.param("annotationId"));
    if (!existsSync(abs)) return c.notFound();
    const data = await readFile(abs);
    return new Response(data, { headers: { "content-type": "image/png", "cache-control": "no-cache" } });
  });

  app.post("/api/reviews/:id/export", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const review = await state.reviews.get(c.req.param("id"));
    if (!review) return c.json({ error: "Review not found" }, 404);
    const body = await c.req.json<{ outDir?: string }>().catch(() => ({} as { outDir?: string }));
    let outDir = defaultExportDir(state.project, review);
    if (body.outDir) {
      const resolved = resolve(state.project.root, body.outDir);
      if (resolved !== state.project.root && !resolved.startsWith(state.project.root + sep)) {
        return c.json({ error: "outDir must be inside the project" }, 400);
      }
      outDir = resolved;
    }
    const result = await writePacket(state.project, review, outDir);
    return c.json({ dir: result.dir, annotationCount: result.packet.annotations.length });
  });

  app.post("/api/reviews/:id/revise", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const review = await state.reviews.get(c.req.param("id"));
    if (!review) return c.json({ error: "Review not found" }, 404);
    const exportDir = defaultExportDir(state.project, review);
    const written = await writePacket(state.project, review, exportDir);
    const revised = await revisePacket(join(written.dir, "packet.json"), join(written.dir, "next-run"));
    return c.json({
      packetDir: written.dir,
      briefDir: revised.dir,
      briefs: revised.briefs.map((brief) => ({
        generationId: brief.generationId,
        briefPath: brief.briefPath,
        templatePath: brief.templatePath,
        brief: brief.brief,
        template: brief.template,
      })),
      primary: {
        generationId: revised.primary.generationId,
        briefPath: revised.primary.briefPath,
        templatePath: revised.primary.templatePath,
        brief: revised.primary.brief,
        template: revised.primary.template,
      },
    });
  });

  app.post("/api/reviews/:id/submit", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const review = await state.reviews.get(c.req.param("id"));
    if (!review) return c.json({ error: "Review not found" }, 404);
    if (!review.annotations.some((annotation) => annotation.status === "open") && !review.generalNote?.trim()) {
      return c.json({ error: "Nothing to submit. Add an annotation or a general note first." }, 400);
    }
    try {
      const outcome = await submitReview(state.project, review);
      broadcast(state, "submissions", { reviewId: review.id });
      return c.json({
        packetDir: outcome.packet.dir,
        briefDir: outcome.revised.dir,
        submission: outcome.submission,
        briefs: outcome.revised.briefs.map((brief) => ({
          generationId: brief.generationId,
          briefPath: brief.briefPath,
          templatePath: brief.templatePath,
          brief: brief.brief,
          template: brief.template,
        })),
        primary: {
          generationId: outcome.revised.primary.generationId,
          briefPath: outcome.revised.primary.briefPath,
          templatePath: outcome.revised.primary.templatePath,
          brief: outcome.revised.primary.brief,
          template: outcome.revised.primary.template,
        },
      });
    } catch (error) {
      return c.json({ error: errorMessage(error) }, 400);
    }
  });

  app.get("/api/feedback", async (c) => {
    if (!state.project) return c.json({ error: "No project open" }, 400);
    const assetId = c.req.query("assetId") ?? undefined;
    const submission = await latestSubmission(state.project.root, assetId);
    return c.json(submission);
  });

  app.get("/api/wait", async (c) => {
    if (!state.project) return c.json({ error: "No project open" }, 400);
    const assetId = c.req.query("assetId") ?? undefined;
    const since = c.req.query("since") ?? undefined;
    const parsedTimeout = Number(c.req.query("timeout") ?? 30);
    const timeoutSeconds = Number.isFinite(parsedTimeout) ? Math.min(55, Math.max(1, parsedTimeout)) : 30;
    const hasNewer = async () => {
      const submission = await latestSubmission(state.project!.root, assetId);
      if (!submission) return null;
      if (since && Date.parse(submission.submittedAt) <= Date.parse(since)) return null;
      return submission;
    };
    const existing = await hasNewer();
    if (existing) return c.json(existing);
    const submission = await waitForSubmission(state.project.root, {
      assetId,
      since: since ?? new Date().toISOString(),
      timeoutMs: timeoutSeconds * 1000,
      signal: c.req.raw.signal,
    });
    if (!submission) return c.json({ timeout: true }, 202);
    return c.json(submission);
  });

  app.delete("/api/assets/:assetId/generations/:generationId", async (c) => {
    if (!state.reviews || !state.project) return c.json({ error: "No project open" }, 400);
    const assetId = c.req.param("assetId");
    const generationId = c.req.param("generationId");
    const entry = state.project.generation(generationId);
    if (!entry) return c.json({ error: `Unknown generation: ${generationId}` }, 404);
    if (entry.manifest.assetId !== assetId) {
      return c.json({ error: `Generation ${generationId} is not part of asset ${assetId}` }, 404);
    }
    const cascade = c.req.query("cascade") === "1" || c.req.query("cascade") === "true";
    try {
      const report = await pruneGenerations(state.project, state.reviews, [generationId], { cascade });
      await state.project.scan();
      broadcast(state, "bundles", { removed: report.removed });
      broadcast(state, "reviews", { annotationsRemoved: report.annotationsRemoved.length });
      return c.json(report);
    } catch (error) {
      if (error instanceof PruneConflictError) {
        return c.json({ error: error.message, descendants: error.descendants }, 409);
      }
      return c.json({ error: errorMessage(error) }, 400);
    }
  });

  app.get("/api/inspector.js", (c) => {
    return new Response(INSPECTOR_SCRIPT, {
      headers: {
        "content-type": "application/javascript; charset=utf-8",
        "cache-control": "no-cache",
        "x-content-type-options": "nosniff",
      },
    });
  });

  app.get("/api/html-to-image.js", async (c) => {
    return new Response(await loadHtmlToImageScript(), {
      headers: {
        "content-type": "application/javascript; charset=utf-8",
        "cache-control": "no-cache",
        "x-content-type-options": "nosniff",
      },
    });
  });

  app.get("/files/*", async (c) => {
    if (!state.project) return c.notFound();
    const url = new URL(c.req.url);
    const parts = url.pathname
      .split("/")
      .filter(Boolean)
      .map((part) => decodeURIComponent(part));
    if (parts.length < 3) return c.notFound();
    const generationId = parts[1];
    const relPath = parts.slice(2).join("/");
    const abs = state.project.resolveFile(generationId, relPath);
    if (!abs) return c.notFound();
    const mediaType = mimeFor(abs);
    const headers: Record<string, string> = {
      "content-type": mediaType,
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
    };
    if (mediaType.startsWith("text/html")) {
      let html = await readFile(abs, "utf8");
      const tags = '<script src="/api/html-to-image.js"></script><script src="/api/inspector.js"></script>';
      if (!html.includes("/api/inspector.js")) {
        if (/<\/body>/i.test(html)) html = html.replace(/<\/body>/i, `${tags}</body>`);
        else html += tags;
      }
      headers["content-security-policy"] = "sandbox allow-scripts allow-forms allow-popups";
      return new Response(html, { headers });
    }
    const data = await readFile(abs);
    return new Response(data, { headers });
  });

  app.get("*", async (c) => {
    const indexPath = join(webDist, "index.html");
    if (!existsSync(indexPath)) {
      return c.text("Mockup Studio web app is not built. Run `npm run build`.", 404);
    }
    const url = new URL(c.req.url);
    const pathname = decodeURIComponent(url.pathname);
    let abs = join(webDist, pathname);
    if (!abs.startsWith(webDist + sep) || !existsSync(abs) || !(await stat(abs)).isFile()) {
      abs = indexPath;
    }
    const data = await readFile(abs);
    return new Response(data, {
      headers: { "content-type": mimeFor(abs), "cache-control": "no-cache" },
    });
  });

  return app;
}

export function reviewForAsset(reviews: Review[], assetId: string): Review | undefined {
  return reviews.find((review) => review.assetId === assetId);
}