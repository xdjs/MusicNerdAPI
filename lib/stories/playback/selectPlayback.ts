import { playbackCoverage } from "./playbackCoverage";
import { matchPlaybackSlots } from "./matchPlaybackSlots";
import type { Story } from "../types";
import type { ReadCard } from "../read/types";
import type { StorySelection, Subject, VerifiedEdition } from "./types";

/** Scope before presentation. A missing recording stays missing after filling its slot. */
export function selectPlayback<K extends Story["kind"]>(
  input: StorySelection<K>,
  subject: Subject,
  editions: (VerifiedEdition | ReadCard)[],
) {
  const { artistIds, match, recordingId } = subject;
  const { inventory, coverage } = playbackCoverage(input, subject, editions);
  const eligible = inventory.filter(
    e =>
      e.format === input.format &&
      (!input.requireImage || e.card.imageUrl) &&
      !input.seen.includes(e.card.id),
  );
  const stories: Story[] = [];
  const cards = eligible.map(e => e.card);
  for (let round = 0; round < input.limit; round++) {
    const slots: Story["kind"][] = [];
    let substituted = false;
    for (const slot of coverage) {
      if (slot.state === "available") slots.push(slot.kind);
      else if (
        !round &&
        !substituted &&
        input.fallback === "artist" &&
        (slot.kind === "track" || slot.kind === "album")
      ) {
        // One substitute in the first round, only for a genuine gap.
        slots.push("artist");
        substituted = true;
      }
    }
    const selected = matchPlaybackSlots(cards, slots, input.limit - stories.length, stories);
    if (!selected.length) break;
    stories.push(...selected);
    if (stories.length >= input.limit) break;
  }
  return { match, artistIds, recordingId, format: input.format, coverage, stories };
}
