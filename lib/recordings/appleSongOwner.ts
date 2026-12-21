import { z } from "zod";
import { RECORDING_LOOKUP_MS } from "@/lib/recordings/const";

const id = z.union([z.number().int().positive(), z.string().regex(/^[1-9]\d*$/)]).transform(String);
const song = z.object({
  wrapperType: z.literal("track"),
  trackId: id,
  artistId: id,
  trackName: z.string().min(1),
  artistName: z.string().min(1),
});

/**
 * Whose song an Apple Music song is, from Apple's public lookup (no key): what lets the API
 * check for itself what a player says about an Apple Music song.
 *
 * @param songId - The Apple Music song ID.
 * @param storefront - The listener's two-letter storefront; Apple's catalog differs by country.
 * @returns The song's artist ID, title and artist name; null when Apple doesn't answer with
 *   that song.
 */
export async function appleSongOwner(
  songId: string,
  storefront: string,
): Promise<{ artistId: string; title: string; artistName: string } | null> {
  try {
    const res = await fetch(
      `https://itunes.apple.com/lookup?id=${encodeURIComponent(songId)}&country=${encodeURIComponent(storefront)}`,
      { signal: AbortSignal.timeout(RECORDING_LOOKUP_MS) },
    );
    if (!res.ok) return null;
    const body = z.object({ results: z.array(z.unknown()) }).safeParse(await res.json());
    const found = song.safeParse(body.data?.results[0]);
    if (!found.success || found.data.trackId !== songId) return null;
    const { artistId, trackName, artistName } = found.data;
    return { artistId, title: trackName, artistName };
  } catch {
    return null;
  }
}
