import { db } from "@/lib/db/db";
import { hasStoryReviews } from "./hasStoryReviews";
import { isGeneratingStories } from "./isGeneratingStories";
import { loadStoryList } from "./loadStoryList";
import { loadTitleSubject } from "./loadTitleSubject";
import { groupStoriesByScope } from "./groupStoriesByScope";
import type { ReadQuery } from "./schemas";

/** Read all eligible levels from one snapshot, including an album without a track match. */
export function readGroupedTitles(artistId: string, query: ReadQuery) {
  const target = { track: query.track, album: query.album };
  return db.transaction(
    async tx => {
      const generating = await isGeneratingStories(tx, artistId);
      const subject = (await hasStoryReviews(tx))
        ? await loadTitleSubject(tx, artistId, target)
        : null;
      const album =
        subject && target.track && target.album
          ? await loadTitleSubject(tx, artistId, { track: null, album: target.album })
          : null;
      const resolved = subject && album ? { ...subject, releaseId: album.releaseId } : subject;
      const { cards } = await loadStoryList(tx, artistId, resolved, target, true);
      return { generating, stories: groupStoriesByScope(cards, query) };
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
