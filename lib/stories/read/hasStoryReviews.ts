import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import { installedSchema } from "./schemas";
import type { Reader } from "./types";

/** Keep reads available on the original baseline. Never treat a partial rollout as no review. */
export async function hasStoryReviews(tx: Reader) {
  const [row] = rowsOf(
    await tx.execute(sql`
   select count(to_regclass('public.'||name))::int as installed
   from unnest(array['music_recordings','music_releases','recording_placements','recording_credits',
    'recording_artist_links','story_editions','story_fact_versions','story_fact_events','story_fact_audits']) names(name)`),
  );
  const parsed = installedSchema.safeParse(row);
  if (!parsed.success) throw Error("Incomplete Stories schema");
  return parsed.data.installed === 9;
}
