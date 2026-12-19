import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { currentPassageSql } from "./currentPassageSql";
import type { NewStory } from "./types";

/**
 * Adds one of an artist's stories while its job is still running, so a listener reads it before
 * the rest are checked. A story the artist already has, word for word, is not added again, so a
 * retry adds nothing. The job is left as it is; `saveStories` finishes it.
 *
 * @param artistId - The artist.
 * @param story - The checked story, with its photo.
 * @param first - Add it only while the artist has no story of their own.
 * @returns The new story's ID, or null when nothing was added.
 */
export async function saveStoryNow(
  artistId: string,
  story: NewStory,
  first = false,
): Promise<string | null> {
  const eligible =
    story.origin && story.sourceUrl
      ? currentPassageSql(artistId, story.sourceUrl, story.origin)
      : sql`true`;
  const same = first
    ? sql`true`
    : sql`(told.headline = ${story.headline} or told.text = ${story.text})`;
  const rows = rowsOf(
    await db.execute(sql`
    insert into stories
      (artist_id, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
    select ${artistId}::uuid, ${story.kind}, ${story.headline}, ${story.text}, ${story.sourceUrl},
           ${story.sourceTitle}, ${story.imageUrl}, ${story.ctaLabel}, ${story.ctaUrl}
    where ${eligible} and not exists (
      select 1 from stories told
      where told.artist_id = ${artistId}::uuid and told.track_key is null
        and told.album_key is null and told.kind <> 'support' and ${same})
    returning id`),
  );
  const row = z.object({ id: z.uuid() }).safeParse(rows[0]);
  return row.success ? row.data.id : null;
}
