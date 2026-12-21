import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";

/** Story research runs allowed in any 24 hours when `STORIES_DAILY_RESEARCH_MAX` isn't set (raised from 200, Pete, 2026-12-21). */
export const STORIES_DAILY_RESEARCH_DEFAULT = 1000;

/**
 * Whether story research has used its allowance for the last 24 hours (Pete, 2026-12-21:
 * a cap before listeners on the web app start research on first play). Every
 * `stories_generate` job counts, whoever queued it. `STORIES_DAILY_RESEARCH_MAX` sets the
 * allowance; anything that isn't a positive whole number means the default.
 *
 * @returns True when no more research should be queued for now.
 */
export async function storyResearchLimitReached(): Promise<boolean> {
  const set = z.coerce.number().int().positive().safeParse(process.env.STORIES_DAILY_RESEARCH_MAX);
  const max = set.success ? set.data : STORIES_DAILY_RESEARCH_DEFAULT;
  const rows = rowsOf(
    await db.execute(sql`
      select count(*)::int as runs from artist_research_jobs
      where kind = ${STORIES_JOB_KIND} and created_at > now() - interval '24 hours'`),
  );
  const counted = z.object({ runs: z.number().int().nonnegative() }).safeParse(rows[0]);
  // A count that can't be read never switches research off.
  return counted.success && counted.data.runs >= max;
}
