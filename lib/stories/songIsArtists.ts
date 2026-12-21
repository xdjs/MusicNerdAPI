import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { getSpotifyHeaders } from "@/lib/spotify/getSpotifyHeaders";
import { readSpotifyJson } from "@/lib/spotify/readSpotifyJson";

const spotifyId = z.string().regex(/^[A-Za-z0-9]{22}$/);
const trackSchema = z.object({
  name: z.string().min(1),
  artists: z.array(z.object({ id: spotifyId })).min(1),
});

/** A title as a listener would say it: no "(feat. X)", "- Single" or "[Remastered]". */
const said = (title: string) =>
  title
    .split(/\s+[([]|\s+-\s+/)[0]
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Whether a song a caller wants researched is real, is this artist's, and has the title
 * they gave: Spotify's own record of the track credits this artist and names it the same.
 * Research is paid, so a title alone is never trusted: this is what stops a caller from
 * having made-up titles, or another artist's songs, researched under an artist.
 *
 * @param songId - The Spotify track ID.
 * @param artistId - The Music Nerd artist the research is for.
 * @param title - The title the caller gave.
 * @returns True only when Spotify confirms all three; false on any doubt or failure.
 */
export async function songIsArtists(
  songId: string,
  artistId: string,
  title: string,
): Promise<boolean> {
  if (!spotifyId.safeParse(songId).success || !said(title)) return false;
  try {
    const track = trackSchema.safeParse(
      await readSpotifyJson(
        `https://api.spotify.com/v1/tracks/${songId}`,
        await getSpotifyHeaders(),
        fetch,
        AbortSignal.timeout(4000),
      ),
    );
    if (!track.success || said(track.data.name) !== said(title)) return false;
    const rows = rowsOf(
      await db.execute(sql`select spotify from artists where id = ${artistId}::uuid`),
    );
    const artist = z.object({ spotify: spotifyId }).safeParse(rows[0]);
    return artist.success && track.data.artists.some(a => a.id === artist.data.spotify);
  } catch (e) {
    console.warn("[songIsArtists] unavailable:", e);
    return false;
  }
}
