import { existsSync, statSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { watch } from "chokidar";
import {
  ProjectConfigSchema,
  RunManifestSchema,
  RUN_SCHEMA,
  type AssetSummary,
  type GenerationSummary,
  type ProjectConfig,
  type ProjectIssue,
  type ProjectSnapshot,
  type RunManifest,
} from "../protocol";

const DEFAULT_IGNORE = [".git", "node_modules", ".mockup", "dist", ".DS_Store"];
const MAX_DEPTH = 12;

export interface GenerationEntry {
  manifest: RunManifest;
  dir: string;
  relDir: string;
  round: number;
  issues: ProjectIssue[];
}

export function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function isIgnored(absPath: string, root: string, ignore: string[]): boolean {
  const rel = toPosix(relative(root, absPath));
  const name = absPath.split(sep).pop() ?? "";
  if (DEFAULT_IGNORE.includes(name)) return true;
  for (const pattern of ignore) {
    const clean = pattern.replace(/\/+$/, "");
    if (!clean) continue;
    if (rel === clean || rel.startsWith(`${clean}/`)) return true;
    if (!clean.includes("/") && name === clean) return true;
  }
  return false;
}

export async function loadProjectConfig(
  root: string,
): Promise<{ config: ProjectConfig; issue?: ProjectIssue }> {
  const configPath = join(root, "mockup.config.json");
  if (!existsSync(configPath)) return { config: {} };
  try {
    const raw = JSON.parse(await readFile(configPath, "utf8"));
    const parsed = ProjectConfigSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        config: {},
        issue: {
          path: "mockup.config.json",
          code: "bad_config",
          message: parsed.error.issues.map((i) => `${i.path.join(".") || "config"}: ${i.message}`).join("; "),
        },
      };
    }
    return { config: parsed.data };
  } catch (error) {
    return {
      config: {},
      issue: {
        path: "mockup.config.json",
        code: "bad_config",
        message: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

interface FoundManifest {
  manifestPath: string;
  dir: string;
}

async function walk(
  dir: string,
  root: string,
  ignore: string[],
  depth: number,
  out: FoundManifest[],
): Promise<void> {
  if (depth > MAX_DEPTH) return;
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const abs = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (isIgnored(abs, root, ignore)) continue;
      await walk(abs, root, ignore, depth + 1, out);
    } else if (entry.isFile() && entry.name === "manifest.json") {
      out.push({ manifestPath: abs, dir });
    }
  }
}

export class ProjectStore {
  readonly root: string;
  readonly config: ProjectConfig;
  private readonly configIssue?: ProjectIssue;
  private generations = new Map<string, GenerationEntry>();
  private assets = new Map<string, GenerationEntry[]>();
  private issues: ProjectIssue[] = [];
  private watcher: ReturnType<typeof watch> | null = null;

  private constructor(root: string, config: ProjectConfig, configIssue?: ProjectIssue) {
    this.root = root;
    this.config = config;
    this.configIssue = configIssue;
  }

  static async open(rootInput: string): Promise<ProjectStore> {
    const root = resolve(rootInput);
    const info = await stat(root).catch(() => null);
    if (!info?.isDirectory()) throw new Error(`Not a directory: ${root}`);
    const { config, issue } = await loadProjectConfig(root);
    const store = new ProjectStore(root, config, issue);
    await store.scan();
    return store;
  }

  async scan(): Promise<void> {
    const ignore = this.config.ignore ?? [];
    const found: FoundManifest[] = [];
    const roots = this.config.runsRoots?.length
      ? this.config.runsRoots.map((r) => resolve(this.root, r))
      : [this.root];
    for (const scanRoot of roots) {
      if (scanRoot !== this.root && !scanRoot.startsWith(this.root + sep)) {
        this.issues.push({
          path: toPosix(relative(this.root, scanRoot)) || scanRoot,
          code: "runs_root_escape",
          message: "runsRoots entry is outside the project root",
        });
        continue;
      }
      await walk(scanRoot, this.root, ignore, 0, found);
    }

    const issues: ProjectIssue[] = this.configIssue ? [this.configIssue] : [];
    const next = new Map<string, GenerationEntry>();

    for (const item of found) {
      const relDir = toPosix(relative(this.root, item.dir)) || ".";
      let raw: unknown;
      try {
        raw = JSON.parse(await readFile(item.manifestPath, "utf8"));
      } catch (error) {
        issues.push({
          path: `${relDir}/manifest.json`,
          code: "bad_json",
          message: error instanceof Error ? error.message : String(error),
        });
        continue;
      }
      if ((raw as { schema?: unknown })?.schema !== RUN_SCHEMA) continue;
      const parsed = RunManifestSchema.safeParse(raw);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          issues.push({
            path: `${relDir}/manifest.json`,
            code: "bad_manifest",
            message: `${issue.path.join(".") || "manifest"}: ${issue.message}`,
          });
        }
        continue;
      }
      const manifest = parsed.data;
      const entryIssues: ProjectIssue[] = [];

      if (next.has(manifest.generationId)) {
        issues.push({
          path: `${relDir}/manifest.json`,
          code: "duplicate_generation",
          message: `generationId ${manifest.generationId} is already used`,
        });
        continue;
      }

      for (const file of manifest.files) {
        const abs = resolve(item.dir, file.path);
        if (!abs.startsWith(item.dir + sep)) {
          entryIssues.push({
            path: `${relDir}/manifest.json`,
            code: "path_escape",
            message: `File path leaves the bundle: ${file.path}`,
          });
        } else if (!existsSync(abs) || !statSync(abs).isFile()) {
          entryIssues.push({
            path: `${relDir}/manifest.json`,
            code: "missing_file",
            message: `File does not exist: ${file.path}`,
          });
        }
      }

      next.set(manifest.generationId, {
        manifest,
        dir: item.dir,
        relDir,
        round: 1,
        issues: entryIssues,
      });
      issues.push(...entryIssues);
    }

    for (const entry of next.values()) {
      const parent = entry.manifest.parentGeneration;
      if (parent && !next.has(parent)) {
        issues.push({
          path: `${entry.relDir}/manifest.json`,
          code: "unknown_parent",
          message: `parentGeneration ${parent} does not exist`,
        });
      }
    }

    for (const entry of next.values()) {
      entry.round = this.roundOf(entry, next, new Set());
    }

    const assets = new Map<string, GenerationEntry[]>();
    for (const entry of next.values()) {
      const list = assets.get(entry.manifest.assetId) ?? [];
      list.push(entry);
      assets.set(entry.manifest.assetId, list);
    }
    for (const list of assets.values()) {
      list.sort((a, b) => a.round - b.round || a.manifest.createdAt.localeCompare(b.manifest.createdAt));
    }

    this.generations = next;
    this.assets = assets;
    this.issues = issues;
  }

  private roundOf(entry: GenerationEntry, map: Map<string, GenerationEntry>, seen: Set<string>): number {
    const id = entry.manifest.generationId;
    if (seen.has(id)) return 1;
    seen.add(id);
    const parentId = entry.manifest.parentGeneration;
    const parent = parentId ? map.get(parentId) : undefined;
    return parent ? 1 + this.roundOf(parent, map, seen) : 1;
  }

  watch(onChange: () => void): void {
    void this.closeWatcher();
    const watcher = watch(this.root, {
      ignoreInitial: true,
      persistent: true,
      ignored: (path: string) => isIgnored(path, this.root, this.config.ignore ?? []),
      awaitWriteFinish: { stabilityThreshold: 250, pollInterval: 50 },
    });
    let timer: ReturnType<typeof setTimeout> | null = null;
    watcher.on("all", () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void this.scan().then(onChange);
      }, 180);
    });
    this.watcher = watcher;
  }

  private async closeWatcher(): Promise<void> {
    if (this.watcher) {
      await this.watcher.close();
      this.watcher = null;
    }
  }

  async close(): Promise<void> {
    await this.closeWatcher();
  }

  snapshot(): ProjectSnapshot {
    return { root: this.root, assets: this.assetSummaries(), issues: [...this.issues] };
  }

  assetSummaries(): AssetSummary[] {
    return [...this.assets.entries()]
      .map(([assetId, generations]) => ({
        assetId,
        assetType: generations[0]?.manifest.assetType ?? "unknown",
        generations: generations.map((g): GenerationSummary => ({ ...g.manifest, round: g.round, relDir: g.relDir })),
      }))
      .sort((a, b) => a.assetId.localeCompare(b.assetId));
  }

  generation(id: string): GenerationEntry | undefined {
    return this.generations.get(id);
  }

  allGenerations(): GenerationEntry[] {
    return [...this.generations.values()];
  }

  resolveFile(generationId: string, relPath: string): string | null {
    const entry = this.generations.get(generationId);
    if (!entry) return null;
    if (relPath.includes("\0")) return null;
    const abs = resolve(entry.dir, relPath);
    if (!abs.startsWith(entry.dir + sep)) return null;
    if (!existsSync(abs) || !statSync(abs).isFile()) return null;
    return abs;
  }

  get runsRoot(): string {
    const first = this.config.runsRoots?.[0];
    return first ? resolve(this.root, first) : join(this.root, "runs");
  }
}