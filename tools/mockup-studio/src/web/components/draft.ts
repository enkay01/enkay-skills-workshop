import type { RunFile } from "../../protocol";
import type { RegionResult } from "../../viewers/types";

export interface DraftState {
  result: RegionResult;
  generationId: string;
  file: RunFile;
}
