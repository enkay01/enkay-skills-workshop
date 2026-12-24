import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  SubmissionSchema,
  type Review,
  type Submission,
} from "../protocol";
import { defaultExportDir, revisePacket, writePacket, type ReviseResult, type WrittenPacket } from "./packet";
import type { ProjectStore } from "./project";

export function submissionsDir(projectRoot: string): string {
  return join(projectRoot, ".mockup", "submissions");
}

function promptFor(review: Review, packetDir: string, briefPaths: string[]): string {
  const open = review.annotations.filter((annotation) => annotation.status === "open");
  const general = review.generalNote?.trim() ? " General note included." : "";
  const briefs = briefPaths.length === 1 ? briefPaths[0] : briefPaths.join(", ");
  return [
    `Review submitted for ${review.assetId}: ${open.length} open item${open.length === 1 ? "" : "s"}.${general}`,
    `Packet: ${join(packetDir, "packet.json")}`,
    `Brief: ${briefs}`,
  ].join("\n");
}

export interface SubmitOutcome {
  packet: WrittenPacket;
  revised: ReviseResult;
  submission: Submission;
}

export async function submitReview(project: ProjectStore, review: Review): Promise<SubmitOutcome> {
  const packetDir = defaultExportDir(project, review);
  const written = await writePacket(project, review, packetDir);
  const revised = await revisePacket(join(written.dir, "packet.json"), join(written.dir, "next-run"));
  const openAnnotations = review.annotations.filter((annotation) => annotation.status === "open");
  const briefs = revised.briefs.map((brief) => ({
    generationId: brief.generationId,
    briefPath: brief.briefPath,
    templatePath: brief.templatePath,
    addresses: openAnnotations
      .filter((annotation) => annotation.generationId === brief.generationId)
      .map((annotation) => annotation.id),
  }));
  const submittedAt = new Date().toISOString();
  const submission = SubmissionSchema.parse({
    schema: "mockup/submission@1",
    reviewId: review.id,
    assetId: review.assetId,
    submittedAt,
    packetDir: written.dir,
    briefDir: revised.dir,
    prompt: promptFor(review, written.dir, briefs.map((brief) => brief.briefPath)),
    generalNote: review.generalNote ?? "",
    annotationCount: review.annotations.length,
    openCount: openAnnotations.length,
    annotations: review.annotations.map((annotation) => ({
      id: annotation.id,
      generationId: annotation.generationId,
      file: annotation.file,
      note: annotation.note,
      kind: annotation.kind,
      severity: annotation.severity,
      anchor: annotation.anchor,
      cropPath: annotation.cropPath,
    })),
    briefs,
  });
  const dir = submissionsDir(project.root);
  await mkdir(dir, { recursive: true });
  const stamp = submittedAt.replace(/[:.]/g, "-");
  const target = join(dir, `${stamp}-${review.id}.json`);
  const tmp = `${target}.${process.pid}.tmp`;
  await writeFile(tmp, `${JSON.stringify(submission, null, 2)}\n`, "utf8");
  await rename(tmp, target);
  return { packet: written, revised, submission };
}

export async function listSubmissions(projectRoot: string): Promise<Submission[]> {
  let names: string[] = [];
  try {
    names = await readdir(submissionsDir(projectRoot));
  } catch {
    return [];
  }
  const out: Submission[] = [];
  for (const name of names.sort().reverse()) {
    if (!name.endsWith(".json")) continue;
    try {
      const parsed = SubmissionSchema.safeParse(
        JSON.parse(await readFile(join(submissionsDir(projectRoot), name), "utf8")),
      );
      if (parsed.success) out.push(parsed.data);
    } catch {
      // Ignore an unreadable submission.
    }
  }
  return out.sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
}

export async function latestSubmission(projectRoot: string, assetId?: string): Promise<Submission | null> {
  const submissions = await listSubmissions(projectRoot);
  return submissions.find((item) => !assetId || item.assetId === assetId) ?? null;
}

export interface WaitOptions {
  assetId?: string;
  since?: string;
  timeoutMs?: number;
  pollMs?: number;
  signal?: AbortSignal;
}

export async function waitForSubmission(projectRoot: string, options: WaitOptions = {}): Promise<Submission | null> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const pollMs = options.pollMs ?? 250;
  const started = Date.now();
  // Without an explicit timestamp, treat the process start as the boundary so a
  // submission that lands while the CLI is still loading modules is not missed.
  const since = options.since ? Date.parse(options.since) : started - Math.round(process.uptime() * 1000);
  for (;;) {
    const submissions = await listSubmissions(projectRoot);
    const match = submissions.find((item) => {
      if (options.assetId && item.assetId !== options.assetId) return false;
      return Date.parse(item.submittedAt) > since;
    });
    if (match) return match;
    if (options.signal?.aborted) return null;
    if (timeoutMs > 0 && Date.now() - started >= timeoutMs) return null;
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}
