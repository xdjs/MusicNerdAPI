import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { readLevelStories } from "@/lib/stories/readLevelStories";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";
import { toStory } from "@/lib/stories/toStory";
import type { StoriesView, StoryTarget } from "@/lib/stories/types";

/**
 * The stories for a target, newest first: the track's, or if it has none the album's, or if that
 * has none the artist's, so there is always something when the artist has stories. Also whether
 * a stories job is pending or running. Reads only: no research, model call or write.
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null for the artist's stories.
 * @returns The level returned, its stories, when its newest set was made, and whether one is coming.
 */
export async function readArtistStories(
  artistId: string,
  target: StoryTarget,
): Promise<StoriesView> {
  const levels: StoryTarget[] = [target];
  if (target.track && target.album) levels.push({ track: null, album: target.album });
  if (target.track || target.album) levels.push({ track: null, album: null });
  let level = levels[0];
  let rows = await readLevelStories(artistId, level);
  for (const next of levels.slice(1)) {
    if (rows.length) break;
    level = next;
    rows = await readLevelStories(artistId, next);
  }
  const live = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  );
  return {
    level: storyLevelOf(level),
    generatedAt: rows[0] ? new Date(rows[0].created_at).toISOString().replace(".000Z", "Z") : null,
    regenerating: live.length > 0,
    stories: rows.map((row, i) => toStory(row, i)),
  };
}
