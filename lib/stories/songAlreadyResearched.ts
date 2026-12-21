import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { songTitleSaid } from "@/lib/stories/songTitleSaid";

/**
 * Whether this song was researched for this artist in the last 30 days, whatever it found.
 * A song with nothing written about it is not searched again on every play. Titles are
 * compared as a listener would say them (`songTitleSaid`), so "Song" and "Song (feat. X)"
 * are one song and a respelled title does not buy another paid run.
 *
 * @param artistId - The artist.
 * @param track - The song's title, as the player sends it.
 * @returns True when a finished song job for it exists.
 */
export async function songAlreadyResearched(artistId: string, track: string): Promise<boolean> {
  const wanted = songTitleSaid(track);
  if (!wanted) return false;
  const rows = rowsOf(
    await db.execute(sql`
      select state->'research'->'target'->>'track' as track from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND} and status = 'done'
        and created_at > now() - interval '30 days'
        and state->'research'->'passageCount' is not null
        and state->'research'->'target'->>'track' is not null
      order by created_at desc limit 500`),
  );
  return rows.some(row => {
    const done = z.object({ track: z.string() }).safeParse(row);
    return done.success && songTitleSaid(done.data.track) === wanted;
  });
}
