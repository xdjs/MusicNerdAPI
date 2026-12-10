import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { compareStories } from "@/lib/stories/compareStories";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { toStory } from "@/lib/stories/toStory";
import type { StoriesView, StoryRow } from "@/lib/stories/types";

/**
 * The artist's one list of stories, newest first (stories added by one generation go by kind,
 * `compareStories`), and whether a stories job is pending or running. Reads only: no research, model call or write.
 *
 * @param artistId - The artist.
 * @returns The stories and whether more are being generated.
 */
export async function readArtistStories(artistId: string): Promise<StoriesView> {
  const rows = rowsOf(
    await db.execute(sql`
      select id, kind, headline, text, source_url, source_title, image_url,
        cta_label, cta_url, created_at
      from artist_stories where artist_id = ${artistId}::uuid order by created_at desc`),
  ) as (StoryRow & { created_at: string })[];
  const live = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  );
  return {
    generating: live.length > 0,
    stories: rows.sort(compareStories).map(toStory),
  };
}
