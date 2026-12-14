import type { ComponentType, ReactNode } from "react";
import type { CameraState, GenerationSummary, Rect, RunFile } from "../protocol";

export interface ViewerInput {
  assetType: string;
  mediaType: string;
  file: string;
  files: RunFile[];
}

export interface ViewerCapabilities {
  anchorKind: "2d" | "view";
  sourceCrop?: boolean;
  zoomPan?: boolean;
  sharedCamera?: boolean;
}

export interface ViewerSharedState {
  [key: string]: unknown;
  camera?: CameraState;
}

export interface MediaSize {
  width: number;
  height: number;
}

export interface ViewerProps {
  generation: GenerationSummary;
  file: RunFile;
  files: RunFile[];
  mode: "review" | "compare" | "read";
  overlay?: ReactNode;
  sharedState?: ViewerSharedState;
  onSharedStateChange?: (state: ViewerSharedState) => void;
  onMediaSize?: (size: MediaSize) => void;
  fileUrl: (path: string) => string;
}

export interface ViewerPlugin {
  id: string;
  label: string;
  priority?: number;
  matches(input: ViewerInput): boolean;
  capabilities: ViewerCapabilities;
  Component: ComponentType<ViewerProps>;
}

export interface RegionResult {
  rect: Rect;
  anchorKind: "2d" | "view";
  crop?: Blob;
  mediaSize?: MediaSize;
  camera?: CameraState;
  canvas?: { width: number; height: number };
}