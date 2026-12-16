import { z } from "zod";
import { numeric, spotifyId } from "../playback/requestSchemas";

export const serviceTrack = z.strictObject({
  appleTrack: numeric.optional(),
  deezerTrack: numeric.optional(),
  spotifyTrack: spotifyId.optional(),
});
const service = serviceTrack.extend({
  appleArtist: numeric.optional(),
  spotifyArtist: spotifyId.optional(),
  deezerArtist: numeric.optional(),
  readOnly: z.literal("true").optional(),
});
export const trackLookupSchema = service
  .refine(q => [q.appleTrack, q.deezerTrack, q.spotifyTrack].filter(Boolean).length === 1)
  .refine(
    q =>
      (!q.appleArtist || q.appleTrack) &&
      (!q.deezerArtist || q.deezerTrack) &&
      (!q.spotifyArtist || q.spotifyTrack),
  )
  .transform(q => {
    const track = q.appleTrack
      ? { provider: "apple" as const, id: q.appleTrack }
      : q.deezerTrack
        ? { provider: "deezer" as const, id: q.deezerTrack }
        : { provider: "spotify" as const, id: q.spotifyTrack ?? "" };
    const id = q.appleArtist ?? q.deezerArtist ?? q.spotifyArtist;
    return { track, artist: id ? { ...track, id } : undefined };
  });
