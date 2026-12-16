import { groupStoriesByScope } from "./groupStoriesByScope";
import { storyLevelOf } from "./storyLevelOf";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { readLevelStories } from "@/lib/stories/readLevelStories";
import { toStory } from "@/lib/stories/toStory";
import type { StoriesView, StoryTarget } from "@/lib/stories/types";

type Grouped = {
  support?: ReturnType<typeof toStory>;
  generating: boolean;
  stories: ReturnType<typeof groupStoriesByScope>;
};
export function readArtistStories(artistId: string, target: StoryTarget): Promise<StoriesView>;
export function readArtistStories(
  artistId: string,
  target: StoryTarget,
  format: "grouped",
): Promise<Grouped>;

/**
 * HTTP reads all matching levels together. The internal flat tool reads one level: the track's, or if it has none the album's, or if that
 * has none the artist's, so there is always something when the artist has stories. Also whether
 * a stories job is pending or running. Reads only: no research, model call or write.
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null for the artist's stories.
 * @param format - Read every applicable level together when explicitly requested.
 * @returns The stories, and whether more are being generated.
 */
export async function readArtistStories(
  artistId: string,
  target: StoryTarget,
  format?: "grouped",
): Promise<StoriesView | Grouped> {
  // saveStories commits the new rows and job completion together. Check the job first
  // so a commit during the story lookups keeps the caller polling for one more read.
  const live = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  );
  const levels: StoryTarget[] = [target];
  if (target.track && target.album) levels.push({ track: null, album: target.album });
  if (target.track || target.album) levels.push({ track: null, album: null });
  if (format) {
    const rows = await readLevelStories(artistId, target, levels.slice(1));
    const stories = groupStoriesByScope(
      rows.map(row => ({
        level: storyLevelOf({
          track: row.track_key ?? null,
          album: row.album_key ?? null,
        }),
        story: toStory(row),
      })),
    );
    const support = rows.find(row => row.kind === "support");
    return {
      generating: live.length > 0,
      stories,
      ...(support ? { support: toStory(support) } : {}),
    };
  }
  let rows = await readLevelStories(artistId, levels[0]);
  for (const next of levels.slice(1)) {
    if (rows.length) break;
    rows = await readLevelStories(artistId, next);
  }
  return {
    generating: live.length > 0,
    stories: rows.map(toStory),
  };
}
