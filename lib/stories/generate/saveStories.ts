import { z } from "zod";
import { storyPassageKey } from "./storyPassageKey";
import { trackStoryResearch } from "@/lib/analytics/trackStoryResearch";
import { currentPassageSql } from "./currentPassageSql";
import { savedStoryEvidenceSql } from "../savedStoryEvidenceSql";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import type { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import type { KnownStory, NewStory } from "@/lib/stories/generate/types";
import { withoutKnownStories } from "@/lib/stories/generate/withoutKnownStories";
import { storyScopeOf } from "@/lib/stories/storyScopeOf";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Adds new stories to the list at its level (the artist's, or the track's or album's) and
 * finishes the job in one transaction, so `generating` turns false as the new stories appear.
 * Nothing is deleted (Pete and Sweetman, 2026-12-10); a current story already there (same page, or same
 * support link) is skipped. A track's or album's stories (TV's shape: artist, track or album, discovery) all carry its key.
 *
 * @param artistId - The artist.
 * @param jobId - The `stories_generate` job.
 * @param stories - The new stories, in order; null adds nothing.
 * @param target - The track and album the stories are about; neither for the artist's.
 * @param audit - Saves only bounded reasons when this job finishes.
 * @param early - Stories this job saved before now, counted in the finish event.
 * @returns How many stories were added; throws on a database error, so the job retries.
 */
export async function saveStories(
  artistId: string,
  jobId: string,
  stories: NewStory[] | null,
  target: StoryTarget = { track: null, album: null },
  audit?: ReturnType<typeof storyDiagnostics>,
  early = 0,
): Promise<number> {
  let editorial = early;
  const count = await db.transaction(async tx => {
    let added = 0;
    const evidence: Record<string, string> = {};
    if (stories) {
      const { where, columns, values } = storyScopeOf(artistId, target);
      const known = rowsOf(
        await tx.execute(
          sql`select source_url, cta_url,headline,text from stories where ${where} and ${savedStoryEvidenceSql()}`,
        ),
      ) as KnownStory[];
      const fresh = withoutKnownStories(stories, known);
      for (const story of stories) if (!fresh.includes(story)) audit?.alreadySaved(story);
      for (const s of fresh) {
        const eligible =
          s.origin && s.sourceUrl ? currentPassageSql(artistId, s.sourceUrl, s.origin) : sql`true`;
        const inserted = await tx.execute(sql`
          insert into stories
            (${columns}, kind, headline, text, source_url, source_title, image_url, cta_label, cta_url)
          select ${values}, ${s.kind}, ${s.headline},
                  ${s.text}, ${s.sourceUrl}, ${s.sourceTitle}, ${s.imageUrl}, ${s.ctaLabel}, ${s.ctaUrl}
          where ${eligible} returning id`);
        if (s.origin && !rowsOf(inserted).length) audit?.sourceChanged(s);
        else {
          const row = z.object({ id: z.uuid() }).safeParse(rowsOf(inserted)[0]);
          if (s.origin && row.success) evidence[row.data.id] = storyPassageKey(s.origin);
          added++;
          if (s.kind !== "support") editorial++;
        }
      }
    }
    await tx.execute(sql`
      update artist_research_jobs
         set status = 'done', claimed_at = null, last_error = null, updated_at = now(),
             state = state || ${JSON.stringify({ storyDiagnostics: audit?.report })}::jsonb${
               Object.keys(evidence).length
                 ? sql` || jsonb_build_object('storyEvidence', coalesce(state->'storyEvidence', '{}'::jsonb) || ${JSON.stringify(evidence)}::jsonb)`
                 : sql``
             }
       where id = ${jobId}::uuid`);
    return added;
  });
  trackStoryResearch({
    phase: "finish",
    result: editorial ? "saved" : "empty",
    stories: editorial,
  });
  return count;
}
