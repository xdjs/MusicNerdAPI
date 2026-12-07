import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";

/**
 * Queues a `stories_generate` job for an artist. The one-live-job-per-artist
 * index makes a second request a no-op, so this returns the live job instead.
 *
 * @param artistId - The artist, already checked to exist.
 * @returns The job, and whether it was already running.
 */
export async function queueStoriesGenerate(
  artistId: string,
): Promise<{ jobId: string; alreadyRunning: boolean }> {
  const created = rowsOf(
    await db.execute(sql`
      insert into artist_research_jobs (artist_id, kind)
      values (${artistId}::uuid, ${STORIES_JOB_KIND})
      on conflict do nothing returning id`),
  ) as { id: string }[];
  if (created[0]) return { jobId: created[0].id, alreadyRunning: false };
  const live = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  ) as { id: string }[];
  if (!live[0]) throw new Error("stories job neither queued nor live");
  return { jobId: live[0].id, alreadyRunning: true };
}
