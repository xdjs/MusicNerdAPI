import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";

/**
 * Adds an artist's Apple Music link, and only ever adds: an artist who has one, an ID
 * another artist holds, and an artist a person has excluded from Apple Music mapping are
 * all left exactly as they are, in the one statement. Saved at the lowest confidence, so
 * any link a person or a stronger source sets later replaces it.
 *
 * @param artistId - The artist.
 * @param appleArtistId - Their Apple Music artist ID.
 * @param reasoning - Why, for whoever reviews the link.
 * @returns Whether a link was added.
 */
export async function addAppleLink(
  artistId: string,
  appleArtistId: string,
  reasoning: string,
): Promise<boolean> {
  const rows = rowsOf(
    await db.execute(sql`
      insert into artist_id_mappings (artist_id, platform, platform_id, confidence, source, reasoning)
      select ${artistId}::uuid, 'apple_music', ${appleArtistId}, 'low'::confidence_level,
        'recording', ${reasoning}
      where not exists (
        select 1 from artist_mapping_exclusions e
        where e.artist_id = ${artistId}::uuid and e.platform = 'apple_music')
      on conflict do nothing
      returning id`),
  );
  return rows.length > 0;
}
