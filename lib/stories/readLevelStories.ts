import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { publicStorySourceSql } from "./publicStorySourceSql";
import { groupedRowSchema } from "./schemas";
import { titleKey } from "./titleKey";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { compareStories } from "@/lib/stories/compareStories";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";
import type { StoryRow, StoryTarget } from "@/lib/stories/types";

/**
 * One level's stories (the target's track, album or artist), newest first; stories added by the
 * same generation go by kind (`compareStories`).
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null.
 * @param context - Additional title levels to read in the same statement for grouped callers.
 * @returns The rows.
 */
export async function readLevelStories(
  artistId: string,
  target: StoryTarget,
  context?: StoryTarget[],
): Promise<
  (StoryRow & { created_at: string; track_key?: string | null; album_key?: string | null })[]
> {
  const scope = storyScopeOf(artistId, target);
  const match =
    context && target.track && target.album
      ? sql`${scope.visible} and (album_key is null or album_key = ${titleKey(target.album)})`
      : scope.visible;
  const where = context?.length
    ? sql`(${sql.join(
        [match, ...context.map(t => storyScopeOf(artistId, t).visible)].map(w => sql`(${w})`),
        sql` or `,
      )})`
    : match;
  const rows = rowsOf(
    await db.execute(sql`
      select id, kind, headline, text, source_url, source_title, image_url,
        cta_label, cta_url, created_at, artist_id <> ${artistId}::uuid as linked${
          context ? sql`, track_key, album_key` : sql``
        }
      from stories where ${where} and ${publicStorySourceSql(artistId)} order by created_at desc`),
  ).filter(row => {
    if (!row || typeof row !== "object" || !("source_url" in row)) return true;
    return (
      row.source_url === null ||
      (typeof row.source_url === "string" && !!publicKnowledgeUrl(row.source_url))
    );
  });
  if (context)
    return rows
      .flatMap(row => {
        const parsed = groupedRowSchema.safeParse(row);
        return parsed.success ? [parsed.data] : [];
      })
      .sort(compareStories);
  return (rows as (StoryRow & { created_at: string })[]).sort(compareStories);
}
