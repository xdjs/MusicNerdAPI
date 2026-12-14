import type { ResearchStep } from "./types";
export const noRetrieval = (action: ResearchStep["action"], key = ""): ResearchStep => ({
  action,
  key,
  maxMicros: 0,
  units: 0,
});
