import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import type { KnownStory, NewStory } from "@/lib/stories/generate/types";
import { withoutKnownStories } from "@/lib/stories/generate/withoutKnownStories";

/**
 * Adds the new set after the artist's existing stories and finishes the job in one transaction,
 * so `regenerating` turns false as the new stories appear. Nothing is deleted (Pete and Sweetman,
 * 2026-12-10); a story the artist already has (same page, or same support link) is skipped.
 *
 * @param artistId - The artist.
 * @param jobId - The `stories_generate` job.
 * @param stories - The new set, in order; null adds nothing.
 * @returns How many stories were added; throws on a database error, so the job retries.
 */
export async function saveStorySet(
  artistId: string,
  jobId: string,
  stories: NewStory[] | null,
): Promise<number> {
  return db.transaction(async tx => {
    let added = 0;
    if (stories) {
      const known = rowsOf(
        await tx.execute(sql`
          select source_url, cta_url, position from artist_stories
          where artist_id = ${artistId}::uuid`),
      ) as (KnownStory & { position: number })[];
      const next = known.reduce((max, k) => Math.max(max, k.position + 1), 0);
      for (const [i, s] of withoutKnownStories(stories, known).entries()) {
        await tx.execute(sql`
          insert into artist_stories
            (artist_id, position, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
          values (${artistId}::uuid, ${next + i}, ${s.kind}, ${s.headline}, ${s.text}, ${s.sourceUrl},
                  ${s.sourceTitle}, ${s.imageUrl}, ${s.ctaLabel}, ${s.ctaUrl})`);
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
