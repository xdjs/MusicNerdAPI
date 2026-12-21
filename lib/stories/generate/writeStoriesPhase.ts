import type { ArtistRow } from "@/lib/artists/types";
import { saveJobProgress } from "@/lib/research/saveJobProgress";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { acceptDraft } from "@/lib/stories/generate/acceptDraft";
import { gatherStoryResearch } from "@/lib/stories/generate/gatherStoryResearch";
import { jobCreditsOf } from "@/lib/stories/generate/jobCreditsOf";
import { jobSongOf } from "@/lib/stories/generate/jobSongOf";
import { jobTargetOf } from "@/lib/stories/generate/jobTargetOf";
import { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { type FirstStory, writeFirstStory } from "@/lib/stories/generate/writeFirstStory";
import { writeStoryDrafts } from "@/lib/stories/generate/writeStoryDrafts";

/**
 * Slice one: gather the research and write the drafts, then hand the job back for the checks.
 * Saved before checking so a slow source check never costs a second writer call. A job queued
 * for a track or album researches it, and the research carries it to the save. An artist with
 * no stories gets up to three told and saved while the leads are chosen; their receipts stay
 * with the job.
 *
 * @param job - The claimed job.
 * @param artist - The artist.
 * @param deadline - End of this worker slice, including time already spent gathering evidence.
 * @returns The slice's outcome.
 */
export async function writeStoriesPhase(
  job: ResearchJob,
  artist: ArtistRow,
  deadline?: number,
): Promise<SliceOutcome> {
  const name = artist.name?.trim() ?? "";
  // The queued state is replaced below: carry the song's other artists to the check.
  const credits = jobCreditsOf(job.state);
  let told: FirstStory[] = [];
  const song = jobSongOf(job.state);
  const research = await gatherStoryResearch(
    artist.id,
    name,
    jobTargetOf(job.state),
    async (passages, timeoutMs, previous) => {
      told = await writeFirstStory(
        artist,
        passages,
        timeoutMs,
        previous,
        song ? (jobTargetOf(job.state).track ?? undefined) : undefined,
      );
      return told.map(story => story.index);
    },
    song,
  );
  // A song job's passages all name the song: what the writer tells from them is its story.
  const written = (await writeStoryDrafts(research, deadline)).map(draft =>
    song && draft.kind === "artist" ? { ...draft, kind: "track" as const } : draft,
  );
  const audit = storyDiagnostics(written);
  if (!written.length)
    audit.report.emptyReason = research.citations.length
      ? "no_drafts"
      : research.passageCount
        ? "no_leads"
        : "no_sources";
  const drafts = written.flatMap((d, draftIndex) => {
    const kept = acceptDraft(d, research.citations, name, audit.reject);
    return kept ? [{ ...kept, draftIndex }] : [];
  });
  const state: StoriesJobState = {
    phase: "check",
    research,
    drafts,
    storyDiagnostics: audit.report,
    ...(credits.length ? { credits } : {}),
    ...(told.length
      ? { storyEvidence: Object.fromEntries(told.map(story => [story.id, story.key])) }
      : {}),
  };
  await saveJobProgress(job.id, 1, { state });
  return {
    done: false,
    progress: `${told.length ? `Saved ${told.length} first. ` : ""}Kept ${drafts.length} of ${written.length} drafts from ${research.citations.length} sources; checking`,
  };
}
