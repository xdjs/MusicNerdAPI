import { db } from "@/lib/db/db";
import { hasStoryReviews } from "./read/hasStoryReviews";
import { loadStoryList } from "./read/loadStoryList";
import { loadTitleSubject } from "./read/loadTitleSubject";
import type { StoryTarget } from "./types";

/** Read a complete title level. Identity, review history and permissions share a snapshot. */
export async function readLevelStories(artistId: string, target: StoryTarget) {
  return db.transaction(
    async tx => {
      const subject = (await hasStoryReviews(tx))
        ? await loadTitleSubject(tx, artistId, target)
        : null;
      return (await loadStoryList(tx, artistId, subject, target)).cards;
    },
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
