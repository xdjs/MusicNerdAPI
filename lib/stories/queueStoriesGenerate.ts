import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { STORIES_JOB_KIND } from "@/lib/stories/const";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Queues a `stories_generate` job for an artist. The one-live-job-per-artist
 * index makes a second request a no-op, so this returns the live job instead,
 * whatever it is about. A track or album rides in the job's state, and so do the other
 * artists credited on the song whose play asked for it (`jobCreditsOf`).
 *
 * @param artistId - The artist, already checked to exist.
 * @param target - The track and album to write about; neither for the artist's stories.
 * @param credits - The other credited artists, by ID.
 * @param aboutSong - Research the target's track as a song (`jobSongOf`).
 * @returns The job, and whether it was already running.
 */
export async function queueStoriesGenerate(
  artistId: string,
  target: StoryTarget = { track: null, album: null },
  credits: string[] = [],
  aboutSong = false,
): Promise<{ jobId: string; alreadyRunning: boolean }> {
  const others = [...new Set(credits)].filter(id => id !== artistId);
  const state = {
    ...(storyLevelOf(target) === "artist" ? {} : { target }),
    ...(others.length ? { credits: others } : {}),
    ...(aboutSong && target.track ? { about: "song" } : {}),
  };
  const created = rowsOf(
    await db.execute(sql`
      insert into artist_research_jobs (artist_id, kind, state)
      values (${artistId}::uuid, ${STORIES_JOB_KIND}, ${JSON.stringify(state)}::jsonb)
      on conflict do nothing returning id`),
  ) as { id: string }[];
  if (created[0]) return { jobId: created[0].id, alreadyRunning: false };
  const live = rowsOf(
    await db.execute(sql`
      select id from artist_research_jobs
      where artist_id = ${artistId}::uuid and kind = ${STORIES_JOB_KIND}
        and status in ('pending', 'running')
      limit 1`),
  ) as { id: string }[];
  if (!live[0]) throw new Error("stories job neither queued nor live");
  return { jobId: live[0].id, alreadyRunning: true };
}
