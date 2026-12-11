import type { ArtistRow } from "@/lib/artists/types";
import { saveJobProgress } from "@/lib/research/saveJobProgress";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { acceptDraft } from "@/lib/stories/generate/acceptDraft";
import { gatherStoryResearch } from "@/lib/stories/generate/gatherStoryResearch";
import { jobTargetOf } from "@/lib/stories/generate/jobTargetOf";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { writeStoryDrafts } from "@/lib/stories/generate/writeStoryDrafts";

/**
 * Slice one: gather the research and write the drafts, then hand the job back for the checks.
 * Saved before checking so a slow source check never costs a second writer call. A job queued
 * for a track or album researches it, and the research carries it to the save.
 *
 * @param job - The claimed job.
 * @param artist - The artist.
 * @returns The slice's outcome.
 */
export async function writeStoriesPhase(
  job: ResearchJob,
  artist: ArtistRow,
): Promise<SliceOutcome> {
  const name = artist.name?.trim() ?? "";
  const research = await gatherStoryResearch(artist.id, name, jobTargetOf(job.state));
  const written = await writeStoryDrafts(research);
  const drafts = written.flatMap(d => {
    const kept = acceptDraft(d, research.citations, name);
    return kept ? [kept] : [];
  });
  const state: StoriesJobState = { phase: "check", research, drafts };
  await saveJobProgress(job.id, 1, { state: state as Record<string, unknown> });
  return {
    done: false,
    progress: `Kept ${drafts.length} of ${written.length} drafts from ${research.citations.length} sources; checking`,
  };
}
