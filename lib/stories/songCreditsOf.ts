import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { getSpotifyHeaders } from "@/lib/spotify/getSpotifyHeaders";
import { readSpotifyJson } from "@/lib/spotify/readSpotifyJson";
import { STORY_CREDITS_MAX } from "@/lib/stories/storyCreditsSchema";

const spotifyId = z.string().regex(/^[A-Za-z0-9]{22}$/);
const trackSchema = z.object({ artists: z.array(z.object({ id: spotifyId })).min(1) });
const artistRow = z.object({ id: z.uuid(), spotify: spotifyId });

/**
 * The Music Nerd artists credited on a song, from Spotify's own record of it, in credit
 * order. A caller names the song; who shares it is never taken from the caller. An artist
 * Music Nerd doesn't have is left out.
 *
 * @param songId - The Spotify track ID.
 * @returns Their artist IDs; none when the song can't be read.
 */
export async function songCreditsOf(songId: string): Promise<string[]> {
  if (!spotifyId.safeParse(songId).success) return [];
  try {
    const track = trackSchema.safeParse(
      await readSpotifyJson(
        `https://api.spotify.com/v1/tracks/${songId}`,
        await getSpotifyHeaders(),
        fetch,
        AbortSignal.timeout(5000),
      ),
    );
    if (!track.success) return [];
    const credited = [...new Set(track.data.artists.map(a => a.id))].slice(
      0,
      STORY_CREDITS_MAX + 1,
    );
    const found = rowsOf(
      await db.execute(sql`
        select id, spotify from artists
        where spotify = any(array[${sql.join(
          credited.map(id => sql`${id}`),
          sql`, `,
        )}]::text[])`),
    ).flatMap(row => {
      const parsed = artistRow.safeParse(row);
      return parsed.success ? [parsed.data] : [];
    });
    return credited.flatMap(id => found.find(artist => artist.spotify === id)?.id ?? []);
  } catch (e) {
    console.warn("[songCreditsOf] unavailable:", e);
    return [];
  }
}
