import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join, relative, resolve, sep } from "node:path";
import {
  PACKET_SCHEMA,
  PacketSchema,
  type Annotation,
  type Packet,
  type PacketGeneration,
  type Review,
} from "../protocol";
import type { ProjectStore } from "./project";

function toPosix(path: string): string {
  return path.split(sep).join("/");
}

function severityLabel(value: Annotation["severity"]): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function shortNote(note: string): string {
  const line = note.trim().split("\n")[0] ?? "";
  return line.length > 80 ? `${line.slice(0, 77)}...` : line || "(no note)";
}

function regionLine(annotation: Annotation): string {
  const r = annotation.anchor.rect;
  return `x=${r.x.toFixed(4)}, y=${r.y.toFixed(4)}, w=${r.w.toFixed(4)}, h=${r.h.toFixed(4)}`;
}

function anchorLines(annotation: Annotation, indent = ""): string[] {
  const anchor = annotation.anchor;
  const lines: string[] = [];
  if (anchor.kind === "dom") {
    const text = anchor.text ? `"${anchor.text.slice(0, 80)}"` : "(no text)";
    lines.push(`${indent}- Element: \`${anchor.selector}\` (${anchor.tag}) ${text}`);
    if (anchor.viewport) {
      lines.push(`${indent}- Viewport: ${anchor.viewport.width}x${anchor.viewport.height}`);
    }
    if (anchor.document) {
      lines.push(
        `${indent}- Document: ${Math.round(anchor.document.width)}x${Math.round(anchor.document.height)}`,
      );
    }
    if (anchor.computed) {
      const interesting = ["display", "position", "width", "height", "fontSize", "color", "backgroundColor", "padding", "margin"]
        .filter((key) => anchor.computed?.[key])
        .map((key) => `${key}: ${anchor.computed?.[key]}`)
        .join("; ");
      if (interesting) lines.push(`${indent}- Computed: ${interesting}`);
    }
    lines.push(`${indent}- Region (normalized to document): ${regionLine(annotation)}`);
    return lines;
  }
  if (anchor.kind === "2d" && anchor.pin) {
    lines.push(
      `${indent}- Pin: x=${anchor.pin.x.toFixed(4)}, y=${anchor.pin.y.toFixed(4)} (normalized to media)`,
    );
    lines.push(`${indent}- Region (normalized): ${regionLine(annotation)}`);
    return lines;
  }
  if (anchor.kind === "view") {
    if (anchor.world) {
      lines.push(
        `${indent}- World point: [${anchor.world.map((value) => value.toFixed(3)).join(", ")}]`,
      );
    }
    if (anchor.camera) {
      lines.push(
        `${indent}- Camera: position [${anchor.camera.position.map((value) => value.toFixed(3)).join(", ")}], target [${anchor.camera.target.map((value) => value.toFixed(3)).join(", ")}], fov ${anchor.camera.fov}`,
      );
    }
    lines.push(`${indent}- Region (normalized to view): ${regionLine(annotation)}`);
    return lines;
  }
  lines.push(`${indent}- Region (normalized): ${regionLine(annotation)}`);
  return lines;
}

export function defaultExportDir(project: ProjectStore, review: Review): string {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  return join(project.root, ".mockup", "exports", `${review.id}-${stamp}`);
}

export async function buildPacket(project: ProjectStore, review: Review): Promise<Packet> {
  const generationIds = [...new Set(review.annotations.map((annotation) => annotation.generationId))];
  if (!generationIds.length && review.generalNote?.trim()) {
    const asset = project.assetSummaries().find((item) => item.assetId === review.assetId);
    const latest = asset?.generations[asset.generations.length - 1];
    if (latest) generationIds.push(latest.generationId);
  }
  const generations: PacketGeneration[] = generationIds.map((id) => {
    const entry = project.generation(id);
    if (!entry) throw new Error(`Generation not found: ${id}`);
    const m = entry.manifest;
    return {
      generationId: m.generationId,
      assetId: m.assetId,
      assetType: m.assetType,
      parentGeneration: m.parentGeneration ?? null,
      addresses: m.addresses ?? [],
      prompt: m.prompt,
      model: m.model,
      parameters: m.parameters ?? {},
      files: m.files,
      relDir: entry.relDir,
      createdAt: m.createdAt,
      notes: m.notes,
    };
  });
  return {
    schema: PACKET_SCHEMA,
    review: {
      id: review.id,
      assetId: review.assetId,
      title: review.title,
      generalNote: review.generalNote ?? "",
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    },
    project: { name: basename(project.root) },
    generations,
    annotations: review.annotations,
    summaryPath: "summary.md",
    instructionPath: "instruction.md",
  };
}

export function summaryMarkdown(packet: Packet): string {
  const lines: string[] = [];
  lines.push(`# Review: ${packet.review.title}`, "");
  lines.push(`Asset: \`${packet.review.assetId}\``);
  const counts = { open: 0, accepted: 0, rejected: 0 };
  for (const annotation of packet.annotations) counts[annotation.status] += 1;
  lines.push(`Annotations: ${counts.open} open, ${counts.accepted} accepted, ${counts.rejected} rejected`, "");
  if (packet.review.generalNote?.trim()) {
    lines.push("## General note", "", packet.review.generalNote.trim(), "");
  }
  for (const annotation of packet.annotations) {
    const label = annotation.kind === "keep" ? "Keep" : severityLabel(annotation.severity);
    lines.push(`## ${label}: ${shortNote(annotation.note)}`, "");
    lines.push(`- Generation: \`${annotation.generationId}\``);
    lines.push(`- File: \`${annotation.file}\``);
    lines.push(...anchorLines(annotation));
    lines.push(`- Crop: ${annotation.cropPath ? `\`${annotation.cropPath}\`` : "none"}`);
    lines.push(`- Status: ${annotation.status}`);
    if (annotation.resolutionNote) lines.push(`- Resolution: ${annotation.resolutionNote}`);
    lines.push(`- Note: ${annotation.note.replace(/\n/g, "\n  ")}`, "");
  }
  if (packet.generations.length) {
    lines.push("## Generations", "");
    for (const generation of packet.generations) {
      const parent = generation.parentGeneration ? `, parent \`${generation.parentGeneration}\`` : "";
      lines.push(`- \`${generation.generationId}\` (${generation.assetType}${parent})`);
    }
  }
  return `${lines.join("\n")}\n`;
}

function taskList(packet: Packet): string[] {
  const lines: string[] = [];
  let index = 1;
  for (const annotation of packet.annotations) {
    if (annotation.status !== "open" || annotation.kind === "keep") continue;
    lines.push(
      `${index}. **${severityLabel(annotation.severity)}**, annotation \`${annotation.id}\`: ${annotation.note || "(no note)"}`,
      `   - Generation: \`${annotation.generationId}\`, file \`${annotation.file}\``,
      ...anchorLines(annotation, "   "),
      `   - Crop: ${annotation.cropPath ? `\`${annotation.cropPath}\`` : "none"}`,
    );
    index += 1;
  }
  return lines;
}

function keepList(packet: Packet): string[] {
  const keeps = packet.annotations.filter(
    (annotation) => annotation.kind === "keep" && annotation.status !== "rejected",
  );
  if (!keeps.length) return [];
  const lines = ["## Preserve", "", "These regions were marked as working. Keep them as they are.", ""];
  for (const annotation of keeps) {
    lines.push(
      `- \`${annotation.id}\`: ${annotation.note || "(no note)"}`,
      `  - Generation: \`${annotation.generationId}\`, file \`${annotation.file}\``,
      ...anchorLines(annotation, "  "),
    );
  }
  return lines;
}

export function instructionMarkdown(packet: Packet): string {
  const openIssues = packet.annotations.filter(
    (annotation) => annotation.status === "open" && annotation.kind === "issue",
  );
  const keepCount = packet.annotations.filter(
    (annotation) => annotation.kind === "keep" && annotation.status !== "rejected",
  ).length;
  const lines: string[] = [];
  lines.push(`# Next generation instruction: ${packet.review.assetId}`, "");
  const keepPhrase = keepCount ? ` and ${keepCount} region${keepCount === 1 ? "" : "s"} to preserve` : "";
  lines.push(
    `You are revising agent-generated visual asset \`${packet.review.assetId}\`. The reviewer marked ${openIssues.length} open issue${openIssues.length === 1 ? "" : "s"}${keepPhrase} in the packet. Address every issue, keep every preserved region, and change nothing else.`,
    "",
  );
  if (packet.review.generalNote?.trim()) {
    lines.push("## General note", "", packet.review.generalNote.trim(), "");
  }
  lines.push("## Inputs", "");
  lines.push("- Packet: `packet.json`");
  lines.push("- Crops: `crops/` (one file per annotation when available)");
  for (const generation of packet.generations) {
    const source = generation.relDir ? `${generation.relDir}/` : "";
    lines.push(`- Generation \`${generation.generationId}\` files: ${generation.files.map((f) => `\`${source}${f.path}\``).join(", ")}`);
  }
  lines.push("", "## Context", "");
  for (const generation of packet.generations) {
    lines.push(`### \`${generation.generationId}\``, "");
    if (generation.prompt) lines.push(`- Prompt: ${generation.prompt}`);
    if (generation.model) lines.push(`- Model: \`${generation.model}\``);
    if (generation.parameters && Object.keys(generation.parameters).length) {
      lines.push(`- Parameters: \`${JSON.stringify(generation.parameters)}\``);
    }
    lines.push("");
  }
  const keeps = keepList(packet);
  if (keeps.length) lines.push(...keeps, "");
  lines.push("## Tasks", "");
  lines.push(...taskList(packet), "");
  lines.push("## Rules", "");
  lines.push("- Change only inside the marked regions. Leave every unannotated region unchanged.");
  lines.push("- Preserve every region marked keep.");
  lines.push("- Do not restyle the asset unless an annotation asks for it.");
  lines.push("- Keep the original prompt, model and parameters unless an annotation asks for a change.");
  lines.push("- If two annotations conflict, resolve them in the order listed and record the choice in the run notes.");
  lines.push("");
  lines.push("## Output", "");
  lines.push("- Emit a new run bundle with `parentGeneration` set to the annotated generation and `addresses` listing the annotation ids you handled.");
  lines.push("- Write the new files next to the manifest and list them in `files`.");
  lines.push("- Validate the manifest against `mockup/run@1` before you finish.");
  return `${lines.join("\n")}\n`;
}

export interface WrittenPacket {
  dir: string;
  packet: Packet;
}

export async function writePacket(project: ProjectStore, review: Review, outDir: string): Promise<WrittenPacket> {
  const dir = resolve(outDir);
  await mkdir(join(dir, "crops"), { recursive: true });
  const packet = await buildPacket(project, review);
  const annotations: Annotation[] = [];
  for (const annotation of packet.annotations) {
    let cropPath: string | null = null;
    if (annotation.cropPath) {
      const source = resolve(project.root, annotation.cropPath);
      if (source.startsWith(project.root + sep) && existsSync(source)) {
        const name = `${annotation.id}.png`;
        await copyFile(source, join(dir, "crops", name));
        cropPath = `crops/${name}`;
      }
    }
    annotations.push({ ...annotation, cropPath });
  }
  const finalPacket: Packet = { ...packet, annotations };
  await writeFile(join(dir, "packet.json"), `${JSON.stringify(finalPacket, null, 2)}\n`, "utf8");
  await writeFile(join(dir, "summary.md"), summaryMarkdown(finalPacket), "utf8");
  await writeFile(join(dir, "instruction.md"), instructionMarkdown(finalPacket), "utf8");
  return { dir, packet: finalPacket };
}

export interface ReviseBrief {
  generationId: string;
  briefPath: string;
  templatePath: string;
  brief: string;
  template: Record<string, unknown>;
}

export interface ReviseResult {
  dir: string;
  briefs: ReviseBrief[];
  primary: ReviseBrief;
}

function buildTemplate(generation: PacketGeneration, annotations: Annotation[]): Record<string, unknown> {
  const stamp = Date.now().toString(36);
  const template: Record<string, unknown> = {
    schema: "mockup/run@1",
    assetId: generation.assetId,
    assetType: generation.assetType,
    generationId: `${generation.generationId}-rev-${stamp}`,
    parentGeneration: generation.generationId,
    addresses: annotations.map((annotation) => annotation.id),
    createdAt: new Date().toISOString(),
    notes: `Revision of ${generation.generationId} addressing ${annotations.length} annotation${annotations.length === 1 ? "" : "s"}`,
    files: [],
  };
  if (generation.prompt) template.prompt = generation.prompt;
  if (generation.model) template.model = generation.model;
  if (generation.parameters && Object.keys(generation.parameters).length) template.parameters = generation.parameters;
  return template;
}

function briefMarkdown(
  packet: Packet,
  packetPath: string,
  generation: PacketGeneration,
  annotations: Annotation[],
  templatePath: string,
  template: Record<string, unknown>,
): string {
  const lines: string[] = [];
  lines.push(`# Revision brief: ${generation.assetId}`, "");
  lines.push(`Parent generation: \`${generation.generationId}\``);
  lines.push(`Open annotations: ${annotations.length}`);
  lines.push(`Packet: \`${packetPath}\``);
  lines.push(`Manifest template: \`${templatePath}\``, "");
  lines.push("## Context", "");
  if (generation.prompt) lines.push(`- Prompt: ${generation.prompt}`);
  if (generation.model) lines.push(`- Model: \`${generation.model}\``);
  if (generation.parameters && Object.keys(generation.parameters).length) {
    lines.push(`- Parameters: \`${JSON.stringify(generation.parameters)}\``);
  }
  const source = generation.relDir ? `${generation.relDir}/` : "";
  for (const file of generation.files) lines.push(`- Source: \`${source}${file.path}\` (${file.mediaType})`);
  const issues = annotations.filter((annotation) => annotation.kind === "issue");
  const keeps = annotations.filter((annotation) => annotation.kind === "keep");
  if (packet.review.generalNote?.trim()) {
    lines.push("", "## General note", "", packet.review.generalNote.trim());
  }
  lines.push("", "## What to change", "");
  let index = 1;
  for (const annotation of issues) {
    lines.push(
      `${index}. **${severityLabel(annotation.severity)}**, \`${annotation.id}\`: ${annotation.note || "(no note)"}`,
      ...anchorLines(annotation, "   "),
      `   - Crop: ${annotation.cropPath ? `\`${annotation.cropPath}\`` : "none"}`,
    );
    index += 1;
  }
  if (keeps.length) {
    lines.push("", "## What to keep", "");
    for (const annotation of keeps) {
      lines.push(
        `- \`${annotation.id}\`: ${annotation.note || "(no note)"}`,
        ...anchorLines(annotation, "   "),
      );
    }
  }
  lines.push("");
  lines.push("## Rules", "");
  lines.push("- Change only inside the marked regions. Leave every unannotated region unchanged.");
  lines.push("- Preserve every region marked keep.");
  lines.push("- Do not restyle the asset unless an annotation asks for it.");
  lines.push("- Keep the original prompt, model and parameters unless an annotation asks for a change.");
  lines.push("- If two annotations conflict, resolve them in the order listed and record the choice in the run notes.");
  lines.push("");
  lines.push("## Output", "");
  lines.push(`1. Produce the revised files for \`${generation.assetId}\`.`);
  lines.push("2. Fill `files` in the manifest template, with a role and media type for each file.");
  lines.push("3. Keep the template's `parentGeneration` and `addresses` so the studio can match the revision to the review.");
  lines.push("4. Validate the manifest against `mockup/run@1` and emit the bundle under the project's runs root.");
  lines.push("");
  lines.push("## Template", "");
  lines.push("```json");
  lines.push(JSON.stringify(template, null, 2));
  lines.push("```");
  return `${lines.join("\n")}\n`;
}

export async function revisePacket(packetPath: string, outDir: string): Promise<ReviseResult> {
  const packet = PacketSchema.parse(JSON.parse(await readFile(packetPath, "utf8")));
  const open = packet.annotations.filter((annotation) => annotation.status === "open");
  const generalNote = packet.review.generalNote?.trim();
  if (!open.length && !generalNote) throw new Error("No open annotations in packet");

  const groups = new Map<string, Annotation[]>();
  for (const annotation of open) {
    const list = groups.get(annotation.generationId) ?? [];
    list.push(annotation);
    groups.set(annotation.generationId, list);
  }
  if (!open.length && generalNote) {
    for (const generation of packet.generations) groups.set(generation.generationId, []);
  }

  const ordered = [...groups.entries()]
    .map(([generationId, annotations]) => {
      const generation = packet.generations.find((item) => item.generationId === generationId);
      if (!generation) throw new Error(`Packet is missing generation ${generationId}`);
      return { generation, annotations };
    })
    .sort((a, b) => a.generation.createdAt.localeCompare(b.generation.createdAt));
  if (!ordered.length) throw new Error("Packet has no generations to revise");

  const dir = resolve(outDir);
  await mkdir(dir, { recursive: true });
  const single = ordered.length === 1;
  const briefs: ReviseBrief[] = [];

  for (const { generation, annotations } of ordered) {
    const template = buildTemplate(generation, annotations);
    const briefPath = join(dir, `${single ? "brief" : `brief-${generation.generationId}`}.md`);
    const templatePath = join(dir, `${single ? "manifest.template" : `manifest-${generation.generationId}.template`}.json`);
    const brief = briefMarkdown(packet, packetPath, generation, annotations, templatePath, template);
    await writeFile(briefPath, brief, "utf8");
    await writeFile(templatePath, `${JSON.stringify(template, null, 2)}\n`, "utf8");
    briefs.push({ generationId: generation.generationId, briefPath, templatePath, brief, template });
  }

  return { dir, briefs, primary: briefs[briefs.length - 1] };
}

export function cropRelativePath(projectRoot: string, abs: string): string {
  return toPosix(relative(projectRoot, abs));
}