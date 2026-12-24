import type {
  Annotation,
  GenerationSummary,
  ProjectSnapshot,
  PruneReport,
  Review,
  RunFile,
  Submission,
} from "../protocol";

export interface ExportResult {
  dir: string;
  annotationCount: number;
}

export interface BriefPayload {
  generationId: string;
  briefPath: string;
  templatePath: string;
  brief: string;
  template: Record<string, unknown>;
}

export interface ReviseResult {
  packetDir: string;
  briefDir: string;
  briefs?: BriefPayload[];
  primary: BriefPayload;
}

export interface SubmitResult extends ReviseResult {
  submission: Submission;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init);
  if (!response.ok) {
    let message = response.statusText;
    try {
      const body = (await response.json()) as { error?: string };
      if (body.error) message = body.error;
    } catch {
      // Keep the status text.
    }
    throw new Error(message);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function json(method: string, body: unknown): RequestInit {
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

export const api = {
  project: () => request<ProjectSnapshot | null>("/api/project"),
  openProject: (root: string) => request<ProjectSnapshot>("/api/project", json("POST", { root })),
  reviews: () => request<Review[]>("/api/reviews"),
  review: (id: string) => request<Review>(`/api/reviews/${id}`),
  ensureReview: (assetId: string) => request<Review>("/api/reviews", json("POST", { assetId })),
  addAnnotation: (reviewId: string, body: unknown) =>
    request<{ annotation: Annotation; review: Review }>(`/api/reviews/${reviewId}/annotations`, json("POST", body)),
  updateAnnotation: (reviewId: string, annotationId: string, patch: unknown) =>
    request<Annotation>(`/api/reviews/${reviewId}/annotations/${annotationId}`, json("PATCH", patch)),
  deleteAnnotation: (reviewId: string, annotationId: string) =>
    request<Review>(`/api/reviews/${reviewId}/annotations/${annotationId}`, { method: "DELETE" }),
  uploadCrop: async (reviewId: string, annotationId: string, blob: Blob): Promise<{ cropPath: string }> => {
    const response = await fetch(`/api/reviews/${reviewId}/annotations/${annotationId}/crop`, {
      method: "POST",
      headers: { "content-type": "image/png" },
      body: blob,
    });
    if (!response.ok) throw new Error(await response.text());
    return (await response.json()) as { cropPath: string };
  },
  deleteGeneration: (assetId: string, generationId: string, options: { cascade?: boolean } = {}) =>
    request<PruneReport>(
      `/api/assets/${encodeURIComponent(assetId)}/generations/${encodeURIComponent(generationId)}${options.cascade ? "?cascade=1" : ""}`,
      { method: "DELETE" },
    ),
  exportReview: (reviewId: string) => request<ExportResult>(`/api/reviews/${reviewId}/export`, json("POST", {})),
  reviseReview: (reviewId: string) => request<ReviseResult>(`/api/reviews/${reviewId}/revise`, json("POST", {})),
  submitReview: (reviewId: string) => request<SubmitResult>(`/api/reviews/${reviewId}/submit`, json("POST", {})),
  updateReview: (reviewId: string, patch: { title?: string; generalNote?: string }) =>
    request<Review>(`/api/reviews/${reviewId}`, json("PATCH", patch)),
};

export function fileUrl(generationId: string, path: string): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `/files/${encodeURIComponent(generationId)}/${encoded}`;
}

export function cropUrl(reviewId: string, annotationId: string, version: string): string {
  return `/api/crops/${reviewId}/${annotationId}?v=${encodeURIComponent(version)}`;
}

export function primaryFile(generation: GenerationSummary): RunFile | undefined {
  return generation.files.find((file) => file.role === "primary") ?? generation.files[0];
}

export function previewFile(generation: GenerationSummary): RunFile | undefined {
  return (
    generation.files.find((file) => file.role === "preview") ??
    generation.files.find((file) => file.role === "primary") ??
    generation.files[0]
  );
}