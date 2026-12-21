import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Whether a stories job for this artist and title finished in the last 10 minutes
 * (xdjs/MusicNerdWeb#1786). A client polls `POST /api/artist/{id}/stories` until `generating`
 * is false; without this window, the first poll after a job finishes would start another.
 * The title is read where the job keeps it: `target` when queued, `research.target` once written.
 *
 * @param artistId - The artist.
 * @param target - The track and album the job would be about; neither for the artist.
 * @returns True when such a job finished, done or failed, in the last 10 minutes.
 */
export async function storiesFinishedRecently(
  artistId: string,
  { track, album }: StoryTarget,
): Promise<boolean> {
  const rows = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('done', 'failed') and updated_at > now() - interval '10 minutes'
        and coalesce(coalesce(state->'target', state->'research'->'target')->>'track', '') = ${track ?? ""}
        and coalesce(coalesce(state->'target', state->'research'->'target')->>'album', '') = ${album ?? ""}
      limit 1`),
  );
  return rows.length > 0;
}
