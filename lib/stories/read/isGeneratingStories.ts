import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "../const";
import type { Reader } from "./types";

/** Artist-wide polling flag. Check before stories so a concurrent save keeps the caller polling. */
export async function isGeneratingStories(tx: Reader, artistId: string) {
  const rows = rowsOf(
    await tx.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  );
  return rows.length > 0;
}
