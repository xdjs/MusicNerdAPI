import { getArtistById } from "@/lib/artists/getArtistById";
import { saveJobProgress } from "@/lib/research/saveJobProgress";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { STORIES_MIN_SLICE_MS } from "@/lib/stories/generate/const";
import { checkStoriesPhase } from "@/lib/stories/generate/checkStoriesPhase";
import { saveStorySet } from "@/lib/stories/generate/saveStorySet";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { writeStoriesPhase } from "@/lib/stories/generate/writeStoriesPhase";

/**
 * One slice of a `stories_generate` job: MNTV's nugget generator, Curious voice, for an artist.
 * Slice one writes, slice two checks and saves. A throw retries the slice (up to MAX_ATTEMPTS).
 *
 * @param job - The claimed job.
 * @param deadline - When the slice must stop, in epoch milliseconds.
 * @returns What the slice did.
 */
export async function runStoriesGenerate(
  job: ResearchJob,
  deadline: number,
): Promise<SliceOutcome> {
  if (deadline - Date.now() < STORIES_MIN_SLICE_MS) {
    await saveJobProgress(job.id, job.cursor);
    return { done: false, waiting: true, progress: "Waiting for a slice long enough for stories" };
  }
  const artist = await getArtistById(job.artistId);
  if (!artist?.name?.trim()) {
    await saveStorySet(job.artistId, job.id, null);
    return { done: true, progress: "Artist has no name; no stories" };
  }
  const state = job.state as StoriesJobState;
  return state.phase === "check"
    ? checkStoriesPhase(job, artist, state)
    : writeStoriesPhase(job, artist);
}
