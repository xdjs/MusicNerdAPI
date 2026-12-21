import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { currentPassageSql } from "./currentPassageSql";
import type { NewStory } from "./types";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Adds one of an artist's first stories, or a song's, while its job is still running, so a listener reads it
 * before the rest are checked. Only while the stories at that level (the artist's own, or the song's) are the
 * ones this run has saved: a second listener, a retry or a finished run adds nothing. The job is left as it is;
 * `saveStories` finishes it.
 *
 * @param artistId - The artist.
 * @param story - The checked story, with its photo.
 * @param told - How many first stories this run has saved already.
 * @param target - The song the stories are about, on a song's run; neither for the artist's.
 * @returns The new story's ID, or null when nothing was added.
 */
export async function saveFirstStory(
  artistId: string,
  story: NewStory,
  told = 0,
  target: StoryTarget = { track: null, album: null },
): Promise<string | null> {
  const scope = storyScopeOf(artistId, target);
  const eligible =
    story.origin && story.sourceUrl
      ? currentPassageSql(artistId, story.sourceUrl, story.origin)
      : sql`true`;
  const rows = rowsOf(
    await db.execute(sql`
    insert into stories
      (${scope.columns}, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
    select ${scope.values}, ${story.kind}, ${story.headline}, ${story.text}, ${story.sourceUrl},
           ${story.sourceTitle}, ${story.imageUrl}, ${story.ctaLabel}, ${story.ctaUrl}
    where ${eligible} and ${told}::int = (
      select count(*) from stories where ${scope.where} and kind <> 'support')
    returning id`),
  );
  const row = z.object({ id: z.uuid() }).safeParse(rows[0]);
  return row.success ? row.data.id : null;
}
