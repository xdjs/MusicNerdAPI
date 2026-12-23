import { SONG_STORY_LIMIT } from "./const";
import { distinctPassage } from "./distinctPassage";
import { orderStories } from "./orderStories";
import type { RejectStory, StoryCitation, StoryDraft } from "./types";
import type { StoryLevel } from "../types";

/** Keep distinct song passages or apply the usual ordering for mixed packets. */
export function selectVerifiedStories(
  candidates: { draft: StoryDraft; page: StoryCitation }[],
  level: StoryLevel,
  modern: boolean,
  reject: RejectStory,
) {
  // A song job keeps every distinct story about the song, not the three-story packet.
  const pagesKept: StoryCitation[] = [];
  const checked =
    modern && level === "track"
      ? candidates
          .filter(entry => {
            if (!distinctPassage(entry.page, pagesKept)) return false;
            pagesKept.push(entry.page);
            return true;
          })
          .slice(0, SONG_STORY_LIMIT)
      : orderStories(candidates, level);
  for (const entry of candidates) {
    if (checked.includes(entry)) continue;
    const repeated = checked.some(c => c.page.url === entry.page.url);
    reject(entry.draft, repeated ? "duplicate_source" : "not_selected");
  }
  return checked;
}
