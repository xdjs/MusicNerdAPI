import { hasStoryReviews } from "./hasStoryReviews";
import { db } from "@/lib/db/db";
import { selectFactPlayback } from "../facts/selectFactPlayback";
import { loadPlaybackSubject } from "../playback/loadPlaybackSubject";
import { loadRecordingSubject } from "./loadRecordingSubject";
import { isGeneratingStories } from "./isGeneratingStories";
import { loadStoryList } from "./loadStoryList";
import type { ReadQuery } from "./schemas";

/** Resolve an exact request once. Never queue generation from this public reader. */
export async function readRecordingStories(artistId: string, query: ReadQuery) {
  const { recordingId, releaseId, provider, kinds, limit, fallback } = query;
  if (!query.recording || !kinds || !limit || !fallback) throw Error("Recording identity required");
  const input = { ...query, kinds, limit, fallback };
  return db.transaction(
    async tx => {
      if (!(await hasStoryReviews(tx))) return { match: "unavailable" };
      const subject = recordingId
        ? await loadRecordingSubject(tx, artistId, recordingId, releaseId)
        : await loadPlaybackSubject(tx, {
            artist: { provider: "musicnerd" as const, id: artistId },
            track: provider,
          });
      if (subject.match === "conflict" || subject.match === "unresolved")
        return { match: subject.match };
      const generating = await isGeneratingStories(tx, artistId);
      const { cards, credits } = await loadStoryList(tx, artistId, subject, null);
      const result = selectFactPlayback(input, subject, { editions: cards, credits });
      return {
        artistId,
        artistIds: subject.artistIds,
        match: subject.match,
        recordingId: subject.recordingId,
        releaseId: subject.releaseId,
        generating,
        stories: result.stories,
        coverage: result.coverage,
        ...(input.includeCredit ? { credit: result.credit ?? null } : {}),
      };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
