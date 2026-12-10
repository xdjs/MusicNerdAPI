import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";
import type { StoryRow, StoryTarget } from "@/lib/stories/types";

/**
 * One level's stories (the target's track, album or artist), newest first: the newest set
 * first, each set in its own order. A set's rows share one `created_at` (one transaction).
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null.
 * @returns The rows.
 */
export async function readLevelStories(
  artistId: string,
  target: StoryTarget,
): Promise<(StoryRow & { created_at: string })[]> {
  const { table, where } = storyScopeOf(artistId, target);
  return rowsOf(
    await db.execute(sql`
      select id, position, kind, headline, text, source_url, source_title, image_url,
        cta_label, cta_url, created_at
      from ${table} where ${where} order by created_at desc, position`),
  ) as (StoryRow & { created_at: string })[];
}
