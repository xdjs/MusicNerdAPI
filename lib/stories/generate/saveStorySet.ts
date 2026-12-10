import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import type { KnownStory, NewStory } from "@/lib/stories/generate/types";
import { withoutKnownStories } from "@/lib/stories/generate/withoutKnownStories";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Adds the new set after the existing stories at its level (the artist's, or the track's or
 * album's) and finishes the job in one transaction, so `regenerating` turns false as the new
 * stories appear. Nothing is deleted (Pete and Sweetman, 2026-12-10); a story already there (same
 * page, or same support link) is skipped. A track's or album's stories about it get its kind.
 *
 * @param artistId - The artist.
 * @param jobId - The `stories_generate` job.
 * @param stories - The new set, in order; null adds nothing.
 * @param target - The track and album the set is about; neither for the artist's.
 * @returns How many stories were added; throws on a database error, so the job retries.
 */
export async function saveStorySet(
  artistId: string,
  jobId: string,
  stories: NewStory[] | null,
  target: StoryTarget = { track: null, album: null },
): Promise<number> {
  return db.transaction(async tx => {
    let added = 0;
    if (stories) {
      const { level, table, where, columns, values } = storyScopeOf(artistId, target);
      const known = rowsOf(
        await tx.execute(sql`select source_url, cta_url, position from ${table} where ${where}`),
      ) as (KnownStory & { position: number })[];
      const next = known.reduce((max, k) => Math.max(max, k.position + 1), 0);
      for (const [i, s] of withoutKnownStories(stories, known).entries()) {
        await tx.execute(sql`
          insert into ${table}
            (${columns}, position, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
          values (${values}, ${next + i}, ${s.kind === "artist" ? level : s.kind}, ${s.headline},
                  ${s.text}, ${s.sourceUrl}, ${s.sourceTitle}, ${s.imageUrl}, ${s.ctaLabel}, ${s.ctaUrl})`);
        added++;
      }
    }
    await tx.execute(sql`
      update artist_research_jobs
         set status = 'done', claimed_at = null, last_error = null, updated_at = now()
       where id = ${jobId}::uuid`);
    return added;
  });
}
