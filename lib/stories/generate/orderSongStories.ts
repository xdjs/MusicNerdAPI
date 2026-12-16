import type { StoryCitation, StoryDraft } from "@/lib/stories/generate/types";

type Checked = { draft: StoryDraft; page: StoryCitation };

/**
 * A track's or album's stories in Music Nerd TV's shape for a song (Sweetman, 2026-12-10): one
 * artist story, one story about the track or album (or, when none is supported, a second artist
 * story: TV's "context" nugget), then one discovery story; never two on the same page.
 *
 * @param checked - The supported drafts, in the writer's order.
 * @param level - The track or album.
 * @returns The ones to keep, in order.
 */
export function orderSongStories(checked: Checked[], level: "track" | "album"): Checked[] {
  const pages = new Set<string>();
  const first = (kind: StoryDraft["kind"]) => {
    const found = checked.find(c => c.draft.kind === kind && !pages.has(c.page.url));
    if (found) pages.add(found.page.url);
    return found ? [found] : [];
  };
  const artist = first("artist");
  const about = first(level);
  const context = about.length ? [] : first("artist");
  return [...artist, ...about, ...context, ...first("discovery")];
}
