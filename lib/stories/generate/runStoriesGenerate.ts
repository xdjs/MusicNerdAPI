import { getArtistById } from "@/lib/artists/getArtistById";
import { saveJobProgress } from "@/lib/research/saveJobProgress";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { jobTargetOf } from "./jobTargetOf";
import { ARTIST_MIN_SLICE_MS, STORIES_MIN_SLICE_MS } from "@/lib/stories/generate/const";
import { checkStoriesPhase } from "@/lib/stories/generate/checkStoriesPhase";
import { saveStories } from "@/lib/stories/generate/saveStories";
import { storiesJobStateSchema } from "@/lib/stories/generate/schemas";
import { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import { writeStoriesPhase } from "@/lib/stories/generate/writeStoriesPhase";

/**
 * One slice of a `stories_generate` job for an artist, track or album.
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
  const state = storiesJobStateSchema.safeParse(job.state);
  const target = jobTargetOf(job.state);
  const artistRun = state.success
    ? state.data.research.passageCount !== undefined
    : !target.track && !target.album;
  if (deadline - Date.now() < (artistRun ? ARTIST_MIN_SLICE_MS : STORIES_MIN_SLICE_MS)) {
    await saveJobProgress(job.id, job.cursor);
    return { done: false, waiting: true, progress: "Waiting for a slice long enough for stories" };
  }
  const artist = await getArtistById(job.artistId);
  if (!artist?.name?.trim()) {
    const audit = storyDiagnostics([]);
    audit.report.emptyReason = "missing_artist_name";
    await saveStories(job.artistId, job.id, null, undefined, audit);
    return { done: true, progress: "Artist has no name; no stories" };
  }
  return state.success
    ? checkStoriesPhase(job, artist, state.data)
    : writeStoriesPhase(job, artist, deadline);
}
