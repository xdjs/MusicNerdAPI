import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { toStory } from "@/lib/stories/toStory";
import type { StoriesView, StoryRow } from "@/lib/stories/types";

/**
 * Every story an artist has, newest first (the newest set first, each set in its own order),
 * and whether a stories job is pending or running. A set's rows share one `created_at` (one
 * transaction). Reads only: no research, model call or write.
 *
 * @param artistId - The artist.
 * @returns The stories, when the newest set was made, and whether a new one is coming.
 */
export async function readArtistStories(artistId: string): Promise<StoriesView> {
  const rows = rowsOf(
    await db.execute(sql`
      select id, position, kind, headline, text, source_url, source_title, image_url,
        cta_label, cta_url, created_at
      from artist_stories where artist_id = ${artistId}::uuid order by created_at desc, position`),
  ) as (StoryRow & { created_at: string })[];
  const live = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  );
  return {
    generatedAt: rows[0] ? new Date(rows[0].created_at).toISOString().replace(".000Z", "Z") : null,
    regenerating: live.length > 0,
    stories: rows.map((row, i) => toStory(row, i)),
  };
}
