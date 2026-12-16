import type { ReadCard } from "./types";
import type { Subject, StorySelection, VerifiedEdition } from "../playback/types";

/** Check the exact subject before applying either playback layout. */
export function playbackInventory<T extends ReadCard | VerifiedEdition>(
  input: Pick<StorySelection, "discovery">,
  subject: Subject,
  editions: T[],
): T[] {
  const { artistIds, match, recordingId, releaseId } = subject;
  return editions.filter(e => {
    if (
      !artistIds.length ||
      ("artistId" in e.card && !artistIds.includes(e.card.artistId)) ||
      match === "conflict" ||
      match === "unresolved"
    )
      return false;
    const scope =
      "scope" in e.card
        ? e.card.scope
        : e.recordingId
          ? "recording"
          : e.releaseId
            ? "release"
            : "artist";
    if (scope === "recording") return !!recordingId && e.recordingId === recordingId;
    if (scope === "release") return !!releaseId && e.releaseId === releaseId;
    return (
      e.card.kind === "artist" ||
      e.card.kind === "support" ||
      (e.card.kind === "discovery" && input.discovery === "artist")
    );
  });
}
