import { distinctPassage } from "./distinctPassage";
import { ARTIST_STORY_LIMIT } from "./const";
import { STORIES_PER_KIND } from "@/lib/stories/generate/const";
import { orderSongStories } from "@/lib/stories/generate/orderSongStories";
import type { StoryCitation, StoryDraft } from "@/lib/stories/generate/types";
import type { StoryLevel } from "@/lib/stories/types";

type Checked = { draft: StoryDraft; page: StoryCitation };

/**
 * One generation's order: artist stories, then discovery, distinct passages for artist runs and one story
 * per page for legacy jobs (MNTV's "no two nuggets share a citation"). A track's or album's go by
 * `orderSongStories` (TV's shape).
 *
 * @param checked - The supported drafts, in the writer's order.
 * @param level - Whose stories these are.
 * @returns The ones to keep, in order.
 */
export function orderStories(checked: Checked[], level: StoryLevel = "artist"): Checked[] {
  if (level !== "artist") return orderSongStories(checked, level);
  const pages: StoryCitation[] = [];
  const expanded = checked.every(c => !!c.page.origin);
  const result: Checked[] = [];
  for (const kind of ["artist", "discovery"] as const) {
    const limit = kind === "artist" && expanded ? ARTIST_STORY_LIMIT : STORIES_PER_KIND;
    let kept = 0;
    for (const item of checked) {
      if (item.draft.kind !== kind || !distinctPassage(item.page, pages)) continue;
      result.push(item);
      pages.push(item.page);
      if (++kept === limit) break;
    }
  }
  return result;
}
