import type { KnownStory, NewStory } from "@/lib/stories/generate/types";

/**
 * The new stories the artist doesn't already have, so generating adds instead of repeating:
 * an artist or discovery story is known by the page it cites, a support story by its link.
 *
 * @param stories - The new stories, in order.
 * @param known - The artist's existing stories.
 * @returns The new stories without the ones already told, in order.
 */
export function withoutKnownStories(stories: NewStory[], known: KnownStory[]): NewStory[] {
  const pages = new Set(known.map(k => k.source_url).filter(Boolean));
  const links = new Set(known.map(k => k.cta_url).filter(Boolean));
  return stories.filter(s =>
    s.kind === "support" ? !links.has(s.ctaUrl) : !pages.has(s.sourceUrl),
  );
}
