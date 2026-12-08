import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import type { NewStory } from "@/lib/stories/generate/types";

/**
 * Swaps in the new set and finishes the job in one transaction, so a reader sees the old set or
 * the new one, never a mix, and `regenerating` turns false at the same moment.
 *
 * @param artistId - The artist.
 * @param jobId - The `stories_generate` job.
 * @param stories - The new set, in order; null keeps the current set.
 * @returns Nothing; throws on a database error, so the job retries.
 */
export async function saveStorySet(
  artistId: string,
  jobId: string,
  stories: NewStory[] | null,
): Promise<void> {
  await db.transaction(async tx => {
    if (stories) {
      await tx.execute(sql`delete from artist_stories where artist_id = ${artistId}::uuid`);
      for (const [position, s] of stories.entries())
        await tx.execute(sql`
          insert into artist_stories
            (artist_id, position, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
          values (${artistId}::uuid, ${position}, ${s.kind}, ${s.headline}, ${s.text}, ${s.sourceUrl},
                  ${s.sourceTitle}, ${s.imageUrl}, ${s.ctaLabel}, ${s.ctaUrl})`);
    }
    await tx.execute(sql`
      update artist_research_jobs
         set status = 'done', claimed_at = null, last_error = null, updated_at = now()
       where id = ${jobId}::uuid`);
  });
}
