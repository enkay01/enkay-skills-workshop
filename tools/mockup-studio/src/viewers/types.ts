import type { ComponentType, ReactNode } from "react";
import type { Annotation, Anchor, CameraState, GenerationSummary, Rect, RunFile } from "../protocol";

export interface ViewerInput {
  assetType: string;
  mediaType: string;
  file: string;
  files: RunFile[];
}

export interface DomMeta {
  selector: string;
  tag: string;
  text?: string;
  viewport?: { width: number; height: number };
  document?: { width: number; height: number };
  computed?: Record<string, string>;
}

export interface ViewerCapabilities {
  anchorKind: Anchor["kind"];
  sourceCrop?: boolean;
  zoomPan?: boolean;
  sharedCamera?: boolean;
  domInspect?: boolean;
  worldPins?: boolean;
}

export interface ViewerSharedState {
  [key: string]: unknown;
  camera?: CameraState;
  view?: { zoom: number; tx: number; ty: number };
}

export interface MediaSize {
  width: number;
  height: number;
}

export interface ViewerFocus {
  nonce: number;
  camera?: CameraState;
  world?: [number, number, number];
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
  annotations?: Annotation[];
  numbersById?: Record<string, number>;
  selectedId?: string | null;
  onSelectAnnotation?: (id: string) => void;
  onRegionDrawn?: (result: RegionResult) => void;
  interactive?: boolean;
  spaceHeld?: boolean;
  focus?: ViewerFocus;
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
  anchorKind: Anchor["kind"];
  crop?: Blob;
  mediaSize?: MediaSize;
  camera?: CameraState;
  canvas?: { width: number; height: number };
  pin?: { x: number; y: number };
  world?: [number, number, number];
  dom?: DomMeta;
}
