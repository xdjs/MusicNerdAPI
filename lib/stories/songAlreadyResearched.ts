import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";

/**
 * Whether this song was researched for this artist in the last 30 days, whatever it found.
 * A song with nothing written about it is not searched again on every play.
 *
 * @param artistId - The artist.
 * @param track - The song's title, as the player sends it.
 * @returns True when a finished song job for it exists.
 */
export async function songAlreadyResearched(artistId: string, track: string): Promise<boolean> {
  const rows = rowsOf(
    await db.execute(sql`
      select 1 from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND} and status = 'done'
        and created_at > now() - interval '30 days'
        and lower(state->'research'->'target'->>'track') = lower(${track})
        and state->'research'->'passageCount' is not null
      limit 1`),
  );
  return rows.length > 0;
}
