import type { z } from "zod";
import type {
  searchCooldownsSchema,
  originalWithHeadingSchema,
  recordingReferenceSchema,
  candidateSchema,
  targetSchema,
  rankedSourceSchema,
  briefSchema,
} from "./schemas";
export type OriginalWithHeading = z.infer<typeof originalWithHeadingSchema>;
export type RecordingReference = z.infer<typeof recordingReferenceSchema>;
export type ResearchTarget = z.infer<typeof targetSchema>;
export type RankedSource = z.infer<typeof rankedSourceSchema>;
export type ResearchBrief = z.infer<typeof briefSchema>;
export type Preparation =
  ResearchBrief | { state: "identity"; reason: "unresolved" | "conflict" } | { state: "covered" };

export type ReviewCandidate = z.infer<typeof candidateSchema>;
export type SearchCooldowns = z.infer<typeof searchCooldownsSchema>;
export type ResearchStep = {
  action:
    | "review_identity"
    | "review_policy"
    | "reuse"
    | "defer"
    | "wait"
    | "inspect"
    | "stop"
    | "budget"
    | "check_stored"
    | "check_credits"
    | "youtube_uploads"
    | "read_original"
    | "instagram_post"
    | "instagram_profile"
    | "exa"
    | "tavily_advanced"
    | "instagram_history";
  key: string;
  units: number;
  maxMicros: number;
  until?: string;
  targetUrl?: string;
  query?: string;
};

export type PlaybackClaim = {
  index: number;
  artist: string;
  subject: string | null;
  kind: ReviewCandidate["kind"];
  attribution: RankedSource["attribution"];
  headline: string;
  text: string;
  document: string;
};
export type PlaybackReview = {
  state: "checked" | "incomplete" | "no_candidates";
  candidates: ReviewCandidate[];
};
