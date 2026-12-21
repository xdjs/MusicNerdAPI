import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicStorySourceSql } from "../publicStorySourceSql";

const row = z.object({ headline: z.string(), text: z.string() });

/**
 * What is already told about an artist's songs and albums: their public track and album
 * stories. A song is researched before its artist (Pete, 2026-12-21), so the artist's own
 * run reads these as told and does not write the same event a second time as an artist
 * story. Kept apart from `artistStoryHistory`, which decides whether an artist has stories
 * of their own yet.
 *
 * @param artistId - The artist.
 * @returns Each story's headline and text, newest first.
 */
export async function songStoriesTold(
  artistId: string,
): Promise<{ headline: string; text: string }[]> {
  const rows = rowsOf(
    await db.execute(sql`
      select stories.headline, stories.text from stories
      where stories.artist_id = ${artistId}::uuid
        and (stories.track_key is not null or stories.album_key is not null)
        and stories.kind in ('track', 'album')
        and ${publicStorySourceSql(artistId)}
      order by stories.created_at desc
      limit 40`),
  );
  return rows.flatMap(x => {
    const parsed = row.safeParse(x);
    return parsed.success ? [parsed.data] : [];
  });
}
