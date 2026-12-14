import { existsSync } from "node:fs";
import { readdir, readFile, rm, rmdir, stat, unlink } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import type { PruneReport } from "../protocol";
import type { ProjectStore } from "./project";
import type { ReviewStore } from "./storage";

export interface PruneOptions {
  /** Also delete later generations whose lineage descends from a removed generation. */
  cascade?: boolean;
  /** Leave exported packets under .mockup/exports in place. */
  keepExports?: boolean;
  /** Report what would happen without touching disk. */
  dryRun?: boolean;
}

export class PruneConflictError extends Error {
  constructor(
    readonly generationId: string,
    readonly descendants: string[],
  ) {
    super(
      `${generationId} has later generations built on it: ${descendants.join(", ")}. Delete them too with cascade.`,
    );
    this.name = "PruneConflictError";
  }
}

function descendantsOf(project: ProjectStore, generationId: string): string[] {
  const found: string[] = [];
  const queue = [generationId];
  const seen = new Set(queue);
  while (queue.length) {
    const current = queue.shift()!;
    for (const entry of project.allGenerations()) {
      const id = entry.manifest.generationId;
      if (entry.manifest.parentGeneration !== current || seen.has(id)) continue;
      seen.add(id);
      found.push(id);
      queue.push(id);
    }
  }
  return found;
}

export interface PrunePlan {
  requested: string[];
  remove: string[];
  descendants: string[];
}

/** Resolve the ids a prune would touch without touching disk. */
export function planPrune(project: ProjectStore, generationIds: string[], options: PruneOptions = {}): PrunePlan {
  const unknown = generationIds.filter((id) => !project.generation(id));
  if (unknown.length) throw new Error(`Unknown generation${unknown.length === 1 ? "" : "s"}: ${unknown.join(", ")}`);
  const remove = new Set<string>();
  const descendants: string[] = [];
  for (const id of generationIds) {
    const later = descendantsOf(project, id);
    if (later.length && !options.cascade) throw new PruneConflictError(id, later);
    remove.add(id);
    for (const child of later) {
      remove.add(child);
      if (!descendants.includes(child)) descendants.push(child);
    }
  }
  return { requested: [...generationIds], remove: [...remove], descendants };
}

async function directorySize(path: string): Promise<number> {
  let total = 0;
  const info = await stat(path).catch(() => null);
  if (!info) return 0;
  if (!info.isDirectory()) return info.size;
  const entries = await readdir(path, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    total += await directorySize(join(path, entry.name));
  }
  return total;
}

interface PacketLike {
  generations?: { generationId?: unknown }[];
}

/**
 * Delete run bundles and every review artefact that points at them.
 * Refuses, before touching disk, to orphan later generations unless cascade is set.
 */
export async function pruneGenerations(
  project: ProjectStore,
  reviews: ReviewStore,
  generationIds: string[],
  options: PruneOptions = {},
): Promise<PruneReport> {
  const dryRun = Boolean(options.dryRun);
  const plan = planPrune(project, generationIds, options);
  const removing = new Set(plan.remove);

  const entries = plan.remove.map((id) => {
    const entry = project.generation(id)!;
    const dir = resolve(entry.dir);
    if (dir === project.root || !dir.startsWith(project.root + sep)) {
      throw new Error(`Refusing to delete ${entry.relDir}: it is not a bundle directory inside the project`);
    }
    return { id, entry, dir };
  });

  const report: PruneReport = {
    removed: plan.remove,
    annotationsRemoved: [],
    cropsRemoved: [],
    claimsCleared: 0,
    exportsRemoved: [],
    bytesFreed: 0,
    dryRun,
  };

  for (const { dir } of entries) report.bytesFreed += await directorySize(dir);

  // Annotations on removed generations go, with their crops. Links from surviving
  // annotations to a removed generation are cleared.
  for (const review of await reviews.list()) {
    let changed = false;
    const kept = [];
    for (const annotation of review.annotations) {
      if (removing.has(annotation.generationId)) {
        report.annotationsRemoved.push(annotation.id);
        const crop = reviews.cropAbs(review.id, annotation.id);
        if (existsSync(crop)) {
          report.cropsRemoved.push(crop);
          if (!dryRun) await unlink(crop).catch(() => undefined);
        }
        changed = true;
        continue;
      }
      if (annotation.addressedByGeneration && removing.has(annotation.addressedByGeneration)) {
        annotation.addressedByGeneration = null;
        report.claimsCleared += 1;
        changed = true;
      }
      kept.push(annotation);
    }
    if (changed) {
      review.annotations = kept;
      if (!dryRun) await reviews.save(review);
    }
  }

  // Exported packets are snapshots that point at generation files. A packet that
  // names a removed generation can no longer be acted on, so it goes with it.
  const exportsDir = join(project.root, ".mockup", "exports");
  const exportDirs = await readdir(exportsDir, { withFileTypes: true }).catch(() => []);
  for (const dirent of exportDirs) {
    if (!dirent.isDirectory()) continue;
    const dir = join(exportsDir, dirent.name);
    let packet: PacketLike;
    try {
      packet = JSON.parse(await readFile(join(dir, "packet.json"), "utf8")) as PacketLike;
    } catch {
      continue;
    }
    const stale = (packet.generations ?? []).some(
      (generation) => typeof generation.generationId === "string" && removing.has(generation.generationId),
    );
    if (!stale) continue;
    report.exportsRemoved.push(dir);
    if (!dryRun && !options.keepExports) await rm(dir, { recursive: true, force: true });
  }

  if (!dryRun) {
    for (const { dir, entry } of entries) {
      await rm(dir, { recursive: true, force: true });
      // Tidy an asset folder that is now empty, for example runs/studio-look.
      const parent = dirname(dir);
      if (parent !== project.root && parent.startsWith(project.root + sep)) {
        await rmdir(parent).catch(() => undefined);
      }
      void entry;
    }
  }

  return report;
}