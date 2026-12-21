import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { songTitleSaid } from "@/lib/stories/songTitleSaid";
import { titleKey } from "@/lib/stories/titleKey";
import type { StoryTarget } from "@/lib/stories/types";

const jobSchema = z.object({
  id: z.uuid(),
  status: z.enum(["live", "done", "failed"]),
  track: z.string().nullable(),
  album: z.string().nullable(),
});

/**
 * The `stories_generate` job that decides what a stories request is told: the newest job
 * about the same thing that is live, finished in the last 30 days or failed in the last 24
 * hours, or else the artist's live job about something else (there is one live job per
 * artist, so that one is what a new request would have to wait behind). The windows are the
 * cool-off: inside them a request reports the result and does not buy another run (30 days as
 * `songAlreadyResearched`; 24 hours as the daily cap). Each target has its own: a song's job
 * answers only for that song (titles compared as `songTitleSaid`, its album ignored), an
 * album's only for that album (`titleKey`), and one with neither only for the artist.
 *
 * @param artistId - The artist.
 * @param target - The track and album asked about; neither for the artist.
 * @returns The job's ID, whether it is live, done or failed, and whether it is about the
 *   target itself (`own`; false only for a live job about something else). Null when none counts.
 */
export async function latestStoriesJob(
  artistId: string,
  target: StoryTarget,
): Promise<{ id: string; status: "live" | "done" | "failed"; own: boolean } | null> {
  const rows = rowsOf(
    await db.execute(sql`
      select id, case when status in ('pending', 'running') then 'live' else status end as status,
        coalesce(state->'target'->>'track', state->'research'->'target'->>'track') as track,
        coalesce(state->'target'->>'album', state->'research'->'target'->>'album') as album
      from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and (status in ('pending', 'running')
          or (status = 'done' and created_at > now() - interval '30 days')
          or (status = 'failed' and updated_at > now() - interval '24 hours'))
      order by (status in ('pending', 'running')) desc, created_at desc
      limit 500`),
  );
  const about = (job: StoryTarget) =>
    job.track
      ? `song ${songTitleSaid(job.track)}`
      : job.album
        ? `album ${titleKey(job.album)}`
        : "";
  let live = null;
  for (const row of rows) {
    const job = jobSchema.safeParse(row);
    if (!job.success) continue;
    const { id, status } = job.data;
    if (about(job.data) === about(target)) return { id, status, own: true };
    if (status === "live") live = { id, status, own: false };
  }
  return live;
}
