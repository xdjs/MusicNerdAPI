import { STORIES_PER_KIND } from "@/lib/stories/generate/const";
import type { StoryCitation, StoryDraft } from "@/lib/stories/generate/types";
import type { StoryLevel } from "@/lib/stories/types";

type Checked = { draft: StoryDraft; page: StoryCitation };

/**
 * One generation's order, never two stories on the same page (MNTV's "no two nuggets share a
 * citation"). For the artist: artist stories, then discovery, at most two of each. For a track or
 * album, Music Nerd TV's shape for a song (Sweetman, 2026-12-10): one artist story, one story about
 * the track or album (or, when none is supported, a second artist story: TV's "context" nugget),
 * then one discovery story.
 *
 * @param checked - The supported drafts, in the writer's order.
 * @param level - Whose stories these are.
 * @returns The ones to keep, in order.
 */
export function orderStories(checked: Checked[], level: StoryLevel): Checked[] {
  const pages = new Set<string>();
  const keep = (kind: StoryDraft["kind"], count: number) => {
    const kept: Checked[] = [];
    for (const c of checked) {
      if (kept.length === count) break;
      if (c.draft.kind !== kind || pages.has(c.page.url)) continue;
      pages.add(c.page.url);
      kept.push(c);
    }
    return kept;
  };
  if (level === "artist")
    return [...keep("artist", STORIES_PER_KIND), ...keep("discovery", STORIES_PER_KIND)];
  const artist = keep("artist", 1);
  const about = keep(level, 1);
  const context = about.length ? [] : keep("artist", 1);
  return [...artist, ...about, ...context, ...keep("discovery", 1)];
}
