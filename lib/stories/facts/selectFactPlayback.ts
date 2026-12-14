import type { PlaybackRequest, Subject } from "../playback/types";
import { selectPlayback } from "../playback/selectPlayback";
import type { loadStoryInventory } from "./loadStoryInventory";

/** Never substitute a byline for a story in the coverage signal. */
export function selectFactPlayback(
  input: PlaybackRequest,
  subject: Subject,
  inventory: Awaited<ReturnType<typeof loadStoryInventory>>,
) {
  const result = selectPlayback(input, subject, inventory.editions);
  const missing = result.coverage.some(c => c.kind === "track" && c.state === "missing");
  const credit =
    missing && !input.requireImage && subject.match === "recording"
      ? (inventory.credits.find(
          c =>
            subject.artistIds.includes(c.artistId) &&
            c.recordingId === subject.recordingId &&
            !input.seen.includes(c.id),
        ) ?? null)
      : null;
  return { ...result, ...(input.includeCredit ? { credit } : {}) };
}
