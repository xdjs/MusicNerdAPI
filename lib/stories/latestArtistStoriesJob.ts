import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";

const jobSchema = z.object({ id: z.uuid(), status: z.enum(["live", "done", "failed"]) });

/**
 * The `stories_generate` job that decides what a stories request is told: the artist's live
 * job, whatever it is about (there is one per artist), or else the newest job about the
 * artist alone that finished in the last 30 days or failed in the last 24 hours. A track's,
 * album's or song's job never answers for the artist. The windows are the cool-off: inside
 * them a request reports the result and does not buy another run (30 days as
 * `songAlreadyResearched`; 24 hours as the daily cap).
 *
 * @param artistId - The artist.
 * @returns The job's ID and whether it is live, done or failed; null when none counts.
 */
export async function latestArtistStoriesJob(
  artistId: string,
): Promise<z.infer<typeof jobSchema> | null> {
  const rows = rowsOf(
    await db.execute(sql`
      select id, case when status in ('pending', 'running') then 'live' else status end as status
      from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and (status in ('pending', 'running')
          or (coalesce(state->'target'->>'track', state->'target'->>'album',
                state->'research'->'target'->>'track', state->'research'->'target'->>'album') is null
            and ((status = 'done' and created_at > now() - interval '30 days')
              or (status = 'failed' and updated_at > now() - interval '24 hours'))))
      order by (status in ('pending', 'running')) desc, created_at desc
      limit 1`),
  );
  const job = jobSchema.safeParse(rows[0]);
  return job.success ? job.data : null;
}
