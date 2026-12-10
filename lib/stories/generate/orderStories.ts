import { STORIES_PER_KIND } from "@/lib/stories/generate/const";
import type { StoryCitation, StoryDraft } from "@/lib/stories/generate/types";

type Checked = { draft: StoryDraft; page: StoryCitation };

/**
 * One generation's order: artist stories, then discovery, at most two of each, and never two stories
 * on the same page (MNTV's "no two nuggets share a citation").
 *
 * @param checked - The supported drafts, in the writer's order.
 * @returns The ones to keep, in order.
 */
export function orderStories(checked: Checked[]): Checked[] {
  const pages = new Set<string>();
  const keep = (kind: StoryDraft["kind"]) =>
    checked
      .filter(c => c.draft.kind === kind)
      .filter(c => !pages.has(c.page.url) && pages.add(c.page.url))
      .slice(0, STORIES_PER_KIND);
  return [...keep("artist"), ...keep("discovery")];
}
