import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { currentPassageSql } from "./currentPassageSql";
import type { NewStory } from "./types";

/**
 * Adds one of an artist's first stories while its job is still running, so a listener reads it
 * before the rest are checked. Only while the artist's own stories are the ones this run has
 * saved: a second listener, a retry or a finished run adds nothing. The job is left as it is;
 * `saveStories` finishes it.
 *
 * @param artistId - The artist.
 * @param story - The checked story, with its photo.
 * @param told - How many first stories this run has saved already.
 * @returns The new story's ID, or null when nothing was added.
 */
export async function saveFirstStory(
  artistId: string,
  story: NewStory,
  told = 0,
): Promise<string | null> {
  const eligible =
    story.origin && story.sourceUrl
      ? currentPassageSql(artistId, story.sourceUrl, story.origin)
      : sql`true`;
  const rows = rowsOf(
    await db.execute(sql`
    insert into stories
      (artist_id, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
    select ${artistId}::uuid, ${story.kind}, ${story.headline}, ${story.text}, ${story.sourceUrl},
           ${story.sourceTitle}, ${story.imageUrl}, ${story.ctaLabel}, ${story.ctaUrl}
    where ${eligible} and ${told}::int = (
      select count(*) from stories told
      where told.artist_id = ${artistId}::uuid and told.track_key is null
        and told.album_key is null and told.kind <> 'support')
    returning id`),
  );
  const row = z.object({ id: z.uuid() }).safeParse(rows[0]);
  return row.success ? row.data.id : null;
}
