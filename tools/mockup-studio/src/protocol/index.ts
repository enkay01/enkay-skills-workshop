import { z } from "zod";

export const RUN_SCHEMA = "mockup/run@1";
export const PACKET_SCHEMA = "mockup/packet@1";

const isoTimestamp = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Expected an ISO 8601 timestamp");

export const RunFileSchema = z.object({
  path: z.string().min(1),
  role: z.string().min(1),
  mediaType: z.string().min(1),
  width: z.number().positive().optional(),
  height: z.number().positive().optional(),
  label: z.string().optional(),
});
export type RunFile = z.infer<typeof RunFileSchema>;

export const RunManifestSchema = z.object({
  schema: z.literal(RUN_SCHEMA),
  assetId: z.string().min(1),
  assetType: z.string().min(1),
  generationId: z.string().min(1),
  parentGeneration: z.string().min(1).nullable().optional(),
  addresses: z.array(z.string().min(1)).optional().default([]),
  prompt: z.string().optional(),
  model: z.string().optional(),
  parameters: z.record(z.string(), z.unknown()).optional().default({}),
  createdAt: isoTimestamp,
  notes: z.string().optional(),
  viewer: z.string().optional(),
  files: z.array(RunFileSchema).min(1),
});
export type RunManifest = z.infer<typeof RunManifestSchema>;

export const ProjectConfigSchema = z.object({
  runsRoots: z.array(z.string()).optional(),
  ignore: z.array(z.string()).optional(),
  server: z
    .object({
      port: z.number().int().positive().optional(),
      host: z.string().optional(),
    })
    .optional(),
});
export type ProjectConfig = z.infer<typeof ProjectConfigSchema>;

export const ProjectIssueSchema = z.object({
  path: z.string(),
  code: z.string(),
  message: z.string(),
});
export type ProjectIssue = z.infer<typeof ProjectIssueSchema>;

export interface GenerationSummary extends RunManifest {
  round: number;
  relDir: string;
}

export interface AssetSummary {
  assetId: string;
  assetType: string;
  generations: GenerationSummary[];
}

export interface ProjectSnapshot {
  root: string;
  assets: AssetSummary[];
  issues: ProjectIssue[];
}

export const RectSchema = z
  .object({
    x: z.number(),
    y: z.number(),
    w: z.number(),
    h: z.number(),
  })
  .refine(
    (r) => r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 && r.x + r.w <= 1.0001 && r.y + r.h <= 1.0001,
    "Rect must be normalized inside 0..1",
  );
export type Rect = z.infer<typeof RectSchema>;

const Vec3Schema = z.tuple([z.number(), z.number(), z.number()]);
export const CameraSchema = z.object({
  position: Vec3Schema,
  target: Vec3Schema,
  fov: z.number().positive(),
});
export type CameraState = z.infer<typeof CameraSchema>;

export const PointSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
});
export type Point = z.infer<typeof PointSchema>;

export const Anchor2DSchema = z.object({
  kind: z.literal("2d"),
  file: z.string().min(1),
  rect: RectSchema,
  sourceSize: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }),
  pin: PointSchema.optional(),
});
export type Anchor2D = z.infer<typeof Anchor2DSchema>;

export const AnchorViewSchema = z.object({
  kind: z.literal("view"),
  file: z.string().min(1),
  rect: RectSchema,
  camera: CameraSchema.optional(),
  world: Vec3Schema.optional(),
  canvas: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).optional(),
});
export type AnchorView = z.infer<typeof AnchorViewSchema>;

export const AnchorDomSchema = z.object({
  kind: z.literal("dom"),
  file: z.string().min(1),
  rect: RectSchema,
  selector: z.string().min(1),
  tag: z.string().min(1),
  text: z.string().optional(),
  viewport: z.object({ width: z.number().int().positive(), height: z.number().int().positive() }).optional(),
  document: z.object({ width: z.number().positive(), height: z.number().positive() }).optional(),
  computed: z.record(z.string(), z.string()).optional(),
});
export type AnchorDom = z.infer<typeof AnchorDomSchema>;

export const AnchorSchema = z.discriminatedUnion("kind", [Anchor2DSchema, AnchorDomSchema, AnchorViewSchema]);
export type Anchor = z.infer<typeof AnchorSchema>;

export const SeveritySchema = z.enum(["blocker", "major", "minor"]);
export type Severity = z.infer<typeof SeveritySchema>;

export const AnnotationKindSchema = z.enum(["issue", "keep"]);
export type AnnotationKind = z.infer<typeof AnnotationKindSchema>;

export const AnnotationStatusSchema = z.enum(["open", "accepted", "rejected"]);
export type AnnotationStatus = z.infer<typeof AnnotationStatusSchema>;

export const AnnotationSchema = z.object({
  id: z.string().min(1),
  assetId: z.string().min(1),
  generationId: z.string().min(1),
  file: z.string().min(1),
  anchor: AnchorSchema,
  cropPath: z.string().nullable(),
  note: z.string(),
  severity: SeveritySchema,
  kind: AnnotationKindSchema.default("issue"),
  status: AnnotationStatusSchema,
  createdAt: isoTimestamp,
  addressedByGeneration: z.string().nullable().optional().default(null),
  resolutionNote: z.string().nullable().optional().default(null),
});
export type Annotation = z.infer<typeof AnnotationSchema>;

export const ReviewSchema = z.object({
  id: z.string().min(1),
  assetId: z.string().min(1),
  title: z.string().min(1),
  generalNote: z.string().optional().default(""),
  createdAt: isoTimestamp,
  updatedAt: isoTimestamp,
  annotations: z.array(AnnotationSchema),
});
export type Review = z.infer<typeof ReviewSchema>;

export const PacketGenerationSchema = z.object({
  generationId: z.string().min(1),
  assetId: z.string().min(1),
  assetType: z.string().min(1),
  parentGeneration: z.string().nullable().optional(),
  addresses: z.array(z.string()).optional().default([]),
  prompt: z.string().optional(),
  model: z.string().optional(),
  parameters: z.record(z.string(), z.unknown()).optional().default({}),
  files: z.array(RunFileSchema),
  relDir: z.string().optional(),
  createdAt: isoTimestamp,
  notes: z.string().optional(),
});
export type PacketGeneration = z.infer<typeof PacketGenerationSchema>;

export const PacketSchema = z.object({
  schema: z.literal(PACKET_SCHEMA),
  review: z.object({
    id: z.string().min(1),
    assetId: z.string().min(1),
    title: z.string().min(1),
    generalNote: z.string().optional().default(""),
    createdAt: isoTimestamp,
    updatedAt: isoTimestamp,
  }),
  project: z.object({ name: z.string().min(1) }),
  generations: z.array(PacketGenerationSchema),
  annotations: z.array(AnnotationSchema),
  summaryPath: z.string(),
  instructionPath: z.string(),
});
export type Packet = z.infer<typeof PacketSchema>;

export const PruneReportSchema = z.object({
  removed: z.array(z.string()),
  annotationsRemoved: z.array(z.string()),
  cropsRemoved: z.array(z.string()),
  claimsCleared: z.number().int(),
  exportsRemoved: z.array(z.string()),
  bytesFreed: z.number().int(),
  dryRun: z.boolean(),
});
export type PruneReport = z.infer<typeof PruneReportSchema>;

export const BriefRefSchema = z.object({
  generationId: z.string().min(1),
  briefPath: z.string(),
  templatePath: z.string(),
  addresses: z.array(z.string()).default([]),
});
export type BriefRef = z.infer<typeof BriefRefSchema>;

export const SubmissionSchema = z.object({
  schema: z.literal("mockup/submission@1"),
  reviewId: z.string().min(1),
  assetId: z.string().min(1),
  submittedAt: isoTimestamp,
  packetDir: z.string().min(1),
  briefDir: z.string().min(1),
  prompt: z.string(),
  generalNote: z.string().default(""),
  annotationCount: z.number().int().nonnegative(),
  openCount: z.number().int().nonnegative(),
  annotations: z.array(
    z.object({
      id: z.string(),
      generationId: z.string(),
      file: z.string(),
      note: z.string(),
      kind: AnnotationKindSchema,
      severity: SeveritySchema,
      anchor: AnchorSchema,
      cropPath: z.string().nullable(),
    }),
  ),
  briefs: z.array(BriefRefSchema),
});
export type Submission = z.infer<typeof SubmissionSchema>;

export function makeId(prefix: string): string {
  const time = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${prefix}_${time}${rand}`;
}

export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function rectFromPoints(ax: number, ay: number, bx: number, by: number): Rect {
  const x = clamp01(Math.min(ax, bx));
  const y = clamp01(Math.min(ay, by));
  const w = clamp01(Math.max(ax, bx)) - x;
  const h = clamp01(Math.max(ay, by)) - y;
  return { x, y, w, h };
}

export function rectCenter(rect: Rect): { x: number; y: number } {
  return { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 };
}