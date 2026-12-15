import { vi } from "vitest";
import { loadStoryInventory } from "../loadStoryInventory";
import { current, packet, row, audit } from "./fixture";

const compact = { headline: "Take one", body: "The band kept its first take of “Blue River.”" };
const both = { ...packet, compact };
const pair = {
  ...row,
  packet: both,
  audit: { ...audit, cohort: audit.cohort.replace("standard", "paired") },
};
const context = {
  match: "recording" as const,
  artistIds: [row.artistId],
  recordingId: row.recordingId,
  releaseId: null,
};
async function list(f: unknown) {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([f])
    .mockResolvedValueOnce([{ ...current, proofKey: row.id }]);
  return (await loadStoryInventory({ execute }, context)).editions;
}

export { compact, both, pair, context, list };
