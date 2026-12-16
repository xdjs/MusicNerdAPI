import { runCatalogMatch } from "@/lib/catalogMatch/runCatalogMatch";
import { runInterviewPreparation } from "@/lib/interviewPreparation/runInterviewPreparation";
import { runSpotifyMatch } from "@/lib/spotifyMatch/runSpotifyMatch";
import { runQuestionResearch } from "@/lib/questionResearch/runQuestionResearch";
import { runSourceExtraction } from "@/lib/sourceExtraction/runSourceExtraction";
import { runLatestRefresh } from "@/lib/latest/runLatestRefresh";
import { runCaptionExtract } from "@/lib/research/runCaptionExtract";
import { runIngest } from "@/lib/research/runIngest";
import { runLoreRefresh } from "@/lib/research/runLoreRefresh";
import { runSourceSearchJob } from "@/lib/research/runSourceSearchJob";
import type { ResearchJob, SliceOutcome } from "@/lib/research/types";
import { queueUnitSyncAfterJob } from "@/lib/units/queueUnitSyncAfterJob";
import { runUnitSync } from "@/lib/units/runUnitSync";
import { runStoriesGenerate } from "@/lib/stories/generate/runStoriesGenerate";

/**
 * Runs one slice of a claimed job with the runner for its kind. When a text-producing job finishes,
 * a `unit_sync` is queued for its artist (`queueUnitSyncAfterJob`, which never rejects).
 *
 * @param job - The claimed job.
 * @param deadline - When the slice must stop, in epoch milliseconds.
 * @returns What the slice did.
 */
export async function runResearchJob(job: ResearchJob, deadline: number): Promise<SliceOutcome> {
  const outcome = await runKind(job, deadline);
  // After the runner returned: outside any of its transactions.
  await queueUnitSyncAfterJob(job, outcome);
  return outcome;
}

function runKind(job: ResearchJob, deadline: number): Promise<SliceOutcome> {
  switch (job.kind) {
    case "catalog_match":
      return runCatalogMatch(job, deadline);
    case "interview_prepare":
      return runInterviewPreparation(job, deadline);
    case "spotify_match":
      return runSpotifyMatch(job, deadline);
    case "question_research":
      return runQuestionResearch(job, deadline);
    case "source_extract":
      return runSourceExtraction(job, deadline);
    case "caption_extract":
      return runCaptionExtract(job, deadline);
    case "lore_refresh":
      return runLoreRefresh(job, deadline);
    case "social_ingest":
      return runIngest(job, deadline);
    case "source_search":
      return runSourceSearchJob(job, deadline);
    case "latest_refresh":
      return runLatestRefresh(job, deadline);
    case "unit_sync":
      return runUnitSync(job, deadline);
    case "stories_generate":
      return runStoriesGenerate(job, deadline);
  }
}
