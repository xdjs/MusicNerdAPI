import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";

/**
 * Whether an artist still has no stories of their own: none at the artist level, whatever
 * their songs and albums have. A request for a song `then` the artist (Pete, 2026-12-21)
 * researches the artist only while this holds, so a listener's every play never starts
 * another artist run.
 *
 * @param artistId - The artist.
 * @returns True when the artist has no artist or discovery story saved under them.
 */
export async function artistStoriesOwed(artistId: string): Promise<boolean> {
  const rows = rowsOf(
    await db.execute(sql`
      select 1 from stories
      where artist_id = ${artistId}::uuid and track_key is null and album_key is null
        and kind in ('artist', 'discovery')
      limit 1`),
  );
  return rows.length === 0;
}
