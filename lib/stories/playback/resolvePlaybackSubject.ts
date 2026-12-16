import { aliasRowsSchema, billingSchema } from "./schemas";
import type { PlaybackRequest, Subject } from "./types";

function unknown(match: "conflict" | "unresolved"): Subject {
  return { match, recordingId: null, releaseId: null, artistIds: [] };
}

/** A missing recording can still have an artist. A contradictory match cannot. */
export function resolvePlaybackSubject(
  request: Pick<PlaybackRequest, "artist" | "track">,
  aliases: unknown[],
  placements: unknown[],
): Subject {
  const identity = aliasRowsSchema.safeParse(aliases);
  if (!identity.success || identity.data.some(r => r.conflict)) return unknown("conflict");
  const artist = identity.data[0];
  if (
    artist?.recordingOnly &&
    (!request.artist ||
      !request.track ||
      request.track.provider !== request.artist.provider ||
      !placements.length)
  )
    return unknown("unresolved");
  if (request.artist && (!artist || !["manual", "high"].includes(artist.confidence)))
    return unknown("unresolved");
  if (!placements.length) {
    return artist
      ? { match: "artist", artistIds: [artist.artistId], recordingId: null, releaseId: null }
      : unknown("unresolved");
  }
  const rows = billingSchema.safeParse(placements);
  if (!rows.success) return unknown("conflict");
  const { recordingId, releaseId } = rows.data[0];
  const artistIds = rows.data.map(r => r.artistId);
  if (
    rows.data.some(
      (r, i) =>
        !r.active ||
        r.position !== i + 1 ||
        r.recordingId !== recordingId ||
        r.releaseId !== releaseId,
    ) ||
    new Set(artistIds).size !== artistIds.length ||
    (artist && !artistIds.includes(artist.artistId))
  )
    return unknown("conflict");
  return { match: "recording", artistIds, recordingId, releaseId };
}
