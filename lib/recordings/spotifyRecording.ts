import { z } from "zod";
import { RECORDING_ARTISTS_MAX, RECORDING_LOOKUP_MS } from "@/lib/recordings/const";
import type { ServiceRecording } from "@/lib/recordings/types";
import { getSpotifyHeaders } from "@/lib/spotify/getSpotifyHeaders";
import { readSpotifyJson } from "@/lib/spotify/readSpotifyJson";

const item = z.object({
  name: z.string().min(1),
  external_ids: z.object({ isrc: z.string() }),
  artists: z.array(z.object({ id: z.string().regex(/^[A-Za-z0-9]{22}$/) })).min(1),
});
const found = z.object({ tracks: z.object({ items: z.array(z.unknown()) }) });

/**
 * A recording on Spotify, by its ISRC: the second bridge, for what Deezer doesn't have.
 * Editions that disagree on the first artist are nobody's, so no artist is ever guessed.
 *
 * @param isrc - The recording's ISRC.
 * @returns Its title and Spotify artist IDs, first credit first; null when Spotify doesn't
 *   have it or its editions disagree. Throws when Spotify can't be read.
 */
export async function spotifyRecording(isrc: string): Promise<ServiceRecording | null> {
  const body = found.parse(
    await readSpotifyJson(
      `https://api.spotify.com/v1/search?type=track&limit=10&q=${encodeURIComponent(`isrc:${isrc}`)}`,
      await getSpotifyHeaders(),
      fetch,
      AbortSignal.timeout(RECORDING_LOOKUP_MS),
    ),
  );
  const editions = body.tracks.items.flatMap(row => {
    const parsed = item.safeParse(row);
    return parsed.success && parsed.data.external_ids.isrc.toUpperCase() === isrc
      ? [parsed.data]
      : [];
  });
  const [first] = editions;
  if (!first || editions.some(e => e.artists[0].id !== first.artists[0].id)) return null;
  const artistIds = [...new Set(first.artists.map(a => a.id))];
  return { title: first.name, artistIds: artistIds.slice(0, RECORDING_ARTISTS_MAX) };
}
