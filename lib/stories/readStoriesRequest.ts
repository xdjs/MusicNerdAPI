import { latestStoriesJob } from "@/lib/stories/latestStoriesJob";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";
import type { StoriesRequest, StoryTarget } from "@/lib/stories/types";

/**
 * Where stories stand for a client that asks once and polls: ready with the stories,
 * researching, researched with nothing reliable found, failed, or not started. Reads only.
 * The state is about what was asked for: the song when a track is named, else the album,
 * else the artist. Stories win over any job, so the first ones saved mid-job are served at
 * once. A request about a song or album always carries the lists, so the album's and the
 * artist's stories are there to show while the song's are still being researched.
 *
 * @param artistId - The artist, already checked to exist.
 * @param target - The track and album asked about; neither for the artist.
 * @returns The state, with the stories or the job it rests on.
 */
export async function readStoriesRequest(
  artistId: string,
  target: StoryTarget = { track: null, album: null },
): Promise<StoriesRequest> {
  // The job is read before the stories: a job that finishes in between is seen as live with
  // its stories already there, never as done with stories this read missed.
  const job = await latestStoriesJob(artistId, target);
  const view = await readArtistStories(artistId, target, "grouped");
  const level = storyLevelOf(target);
  if (view.stories[level].length) return { state: "ready", ...view };
  const lists = level === "artist" ? {} : { stories: view.stories };
  if (!job) return { state: "not_started", ...lists };
  if (job.status === "live") return { state: "researching", jobId: job.id, ...lists };
  return { state: job.status === "done" ? "none" : "failed", jobId: job.id, ...lists };
}
