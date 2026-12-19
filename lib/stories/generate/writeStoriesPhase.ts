import type { ArtistRow } from "@/lib/artists/types";
import { saveJobProgress } from "@/lib/research/saveJobProgress";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { acceptDraft } from "@/lib/stories/generate/acceptDraft";
import { artistStoryHistory } from "@/lib/stories/generate/artistStoryHistory";
import { gatherStoryResearch } from "@/lib/stories/generate/gatherStoryResearch";
import { jobTargetOf } from "@/lib/stories/generate/jobTargetOf";
import { storyDesk } from "@/lib/stories/generate/storyDesk";
import { storyDiagnostics } from "@/lib/stories/generate/storyDiagnostics";
import type { StoriesJobState } from "@/lib/stories/generate/types";
import { type FirstStory, writeFirstStory } from "@/lib/stories/generate/writeFirstStory";
import { writeStoryDrafts } from "@/lib/stories/generate/writeStoryDrafts";

/**
 * Slice one: gather the research and write the drafts, then hand the job back for the checks.
 * Saved before checking so a slow source check never costs a second writer call. A job queued
 * for a track or album researches it, and the research carries it to the save. An artist with
 * no stories gets one told and saved while the leads are chosen; its receipt stays with the job.
 * An artist's stories are then checked, reviewed and saved as each is written (`storyDesk`), so
 * a listener gets them as they are ready; what is not finished in time is left for the check.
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
  let first: FirstStory | undefined;
  const research = await gatherStoryResearch(
    artist.id,
    name,
    jobTargetOf(job.state),
    async (passages, timeoutMs) => {
      first = await writeFirstStory(artist, passages, timeoutMs);
      return first?.index;
    },
  );
  const told = first as FirstStory | undefined;
  const desk =
    research.passageCount !== undefined && research.citations.length
      ? storyDesk(artist, await artistStoryHistory(artist.id))
      : undefined;
  const end = deadline ?? Date.now() + 41000;
  const written = await writeStoryDrafts(research, end, desk?.offer);
  const early = await desk?.close(end - 1000);
  const audit = storyDiagnostics(written);
  if (!written.length)
    audit.report.emptyReason = research.citations.length
      ? "no_drafts"
      : research.passageCount
        ? "no_leads"
        : "no_sources";
  const drafts = written.flatMap((d, draftIndex) => {
    const kept = acceptDraft(d, research.citations, name, audit.reject);
    const dropped = early?.rejected.get(d);
    if (kept && dropped) audit.reject(...dropped);
    if (!kept || dropped) return [];
    return [{ ...kept, draftIndex, ...(early?.saved.has(d) ? { told: true } : {}) }];
  });
  const receipts = [...(early?.saved.values() ?? []), ...(told ? [told] : [])];
  const open = drafts.filter(d => !d.told).length;
  const state: StoriesJobState = {
    phase: "check",
    research,
    drafts,
    storyDiagnostics: audit.report,
    ...(receipts.length
      ? { storyEvidence: Object.fromEntries(receipts.map(r => [r.id, r.key])) }
      : {}),
  };
  await saveJobProgress(job.id, 1, { state });
  return {
    done: false,
    progress: `${told ? "Saved a first story. " : ""}Saved ${early?.saved.size ?? 0} as written. Kept ${open} of ${written.length} drafts from ${research.citations.length} sources; checking`,
  };
}
