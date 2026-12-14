import { matchPlaybackSlots } from "./matchPlaybackSlots";
import type { PlaybackKind, PlaybackRequest, Subject, VerifiedEdition } from "./types";

/** Scope before presentation. A missing recording stays missing after filling its slot. */
export function selectPlayback(
  input: PlaybackRequest,
  subject: Subject,
  editions: VerifiedEdition[],
) {
  const { artistIds, match, recordingId, releaseId } = subject;
  const inventory = editions.filter(e => {
    if (!artistIds.includes(e.card.artistId) || match === "conflict" || match === "unresolved")
      return false;
    if (e.card.scope === "recording") return !!recordingId && e.recordingId === recordingId;
    if (e.card.scope === "release") return !!releaseId && e.releaseId === releaseId;
    return (
      e.card.kind === "artist" || (e.card.kind === "discovery" && input.discovery === "artist")
    );
  });
  function state(kind: PlaybackKind) {
    const exact = kind === "track" || (kind === "discovery" && input.discovery === "direct");
    if (!artistIds.length || (exact && !recordingId) || (kind === "album" && !releaseId))
      return "unresolved";
    return inventory.some(e => e.card.kind === kind) ? "available" : "missing";
  }
  const coverage = input.kinds.map(kind => ({ kind, state: state(kind) }));
  const eligible = inventory.filter(
    e =>
      e.format === input.format &&
      (!input.requireImage || e.card.imageUrl) &&
      !input.seen.includes(e.card.id),
  );
  const stories: VerifiedEdition["card"][] = [];
  const cards = eligible.map(e => e.card);
  for (let round = 0; round < input.limit; round++) {
    const slots: PlaybackKind[] = [];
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
