import { latestArtistStoriesJob } from "@/lib/stories/latestArtistStoriesJob";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import type { StoriesRequest } from "@/lib/stories/types";

/**
 * Where an artist's stories stand, for a client that asks once and polls: ready with the
 * stories, researching, researched with nothing reliable found, failed, or not started.
 * Reads only. Stories win over any job, so the first ones saved mid-job are served at once.
 *
 * @param artistId - The artist, already checked to exist.
 * @returns The state, with the stories or the job it rests on.
 */
export async function readStoriesRequest(artistId: string): Promise<StoriesRequest> {
  // The job is read before the stories: a job that finishes in between is seen as live with
  // its stories already there, never as done with stories this read missed.
  const job = await latestArtistStoriesJob(artistId);
  const view = await readArtistStories(artistId, { track: null, album: null }, "grouped");
  if (view.stories.artist.length) return { state: "ready", ...view };
  if (!job) return { state: "not_started" };
  if (job.status === "live") return { state: "researching", jobId: job.id };
  return { state: job.status === "done" ? "none" : "failed", jobId: job.id };
}
