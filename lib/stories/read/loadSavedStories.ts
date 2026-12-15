import { groupedRowSchema } from "../schemas";
import { publicStorySourceSql } from "../publicStorySourceSql";
import { titleKey } from "../titleKey";
import { storyLevelOf } from "../storyLevelOf";
import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import { storyScopeOf } from "../storyScopeOf";
import { toStory } from "../toStory";
import type { StoryTarget } from "../types";
import { savedRowSchema } from "./schemas";
import type { Reader, ReadCard } from "./types";

/** A review owns its ID permanently. A private or superseded original cannot serve legacy copy. */
export async function loadSavedStories(
  tx: Reader,
  artistId: string,
  target: StoryTarget,
  reviewed: boolean,
  grouped = false,
): Promise<ReadCard[]> {
  const scope = storyScopeOf(artistId, target);
  const levels = [scope.where];
  if (grouped && target.track && target.album) {
    levels[0] = sql`${scope.where} and (album_key is null or album_key = ${titleKey(target.album)})`;
    levels.push(storyScopeOf(artistId, { track: null, album: target.album }).where);
  }
  if (grouped && (target.track || target.album))
    levels.push(storyScopeOf(artistId, { track: null, album: null }).where);
  const where =
    levels.length === 1
      ? scope.where
      : sql`(${sql.join(
          levels.map(w => sql`(${w})`),
          sql` or `,
        )})`;

  const unmanaged = reviewed
    ? sql`
  and not exists(select 1 from story_editions e where e.story_id=stories.id)
  and not exists(select 1 from story_fact_versions f where f.fact_id=stories.id)`
    : sql``;
  const rows = rowsOf(
    await tx.execute(sql`
  select id, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url, created_at, track_key, album_key
  from stories where ${where} ${unmanaged}
   and ${publicStorySourceSql()}
  order by created_at desc`),
  );
  return rows.flatMap(row => {
    const result = (grouped ? groupedRowSchema : savedRowSchema).safeParse(row);
    if (!result.success) return [];
    return [
      {
        ...(grouped
          ? {
              level: storyLevelOf({
                track: result.data.track_key ?? null,
                album: result.data.album_key ?? null,
              }),
            }
          : {}),
        card: toStory(result.data),
        format: "standard" as const,
        createdAt: result.data.created_at,
        recordingId: null,
        releaseId: null,
      },
    ];
  });
}
