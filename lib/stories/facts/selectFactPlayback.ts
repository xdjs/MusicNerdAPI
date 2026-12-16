import { groupStoriesByScope } from "../read/groupStoriesByScope";
import { playbackCoverage } from "../playback/playbackCoverage";
import type { ReadCard } from "../read/types";
import type { StorySelection, Subject } from "../playback/types";
import { selectPlayback } from "../playback/selectPlayback";
import type { loadStoryInventory } from "./loadStoryInventory";

/** Never substitute a byline for a story in the coverage signal. */
export function selectFactPlayback(
  input: StorySelection & { groupBy?: "scope" },
  subject: Subject,
  inventory: {
    editions: ReadCard[];
    credits: Awaited<ReturnType<typeof loadStoryInventory>>["credits"];
  },
) {
  const selection = input.groupBy
    ? playbackCoverage(input, subject, inventory.editions)
    : selectPlayback(input, subject, inventory.editions);
  const { coverage } = selection;
  const stories =
    "inventory" in selection ? groupStoriesByScope(selection.inventory, input) : selection.stories;
  const missing = coverage.some(c => c.kind === "track" && c.state === "missing");
  const credit =
    missing && !input.requireImage && subject.match === "recording"
      ? (inventory.credits.find(
          c =>
            subject.artistIds.includes(c.artistId) &&
            c.recordingId === subject.recordingId &&
            !input.seen.includes(c.id),
        ) ?? null)
      : null;
  return { stories, coverage, ...(input.includeCredit ? { credit } : {}) };
}
