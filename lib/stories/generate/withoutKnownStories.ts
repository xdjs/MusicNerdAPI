import type { KnownStory, NewStory } from "@/lib/stories/generate/types";

/**
 * The new stories the artist doesn't already have, so generating adds instead of repeating:
 * legacy cards match on page, reviewed separate passages on copy, and support on its link.
 *
 * @param stories - The new stories, in order.
 * @param known - The artist's existing stories.
 * @returns The new stories without the ones already told, in order.
 */
export function withoutKnownStories(stories: NewStory[], known: KnownStory[]): NewStory[] {
  const pages = new Set(known.map(k => k.source_url).filter(Boolean));
  const links = new Set(known.map(k => k.cta_url).filter(Boolean));
  return stories.filter(s =>
    s.kind === "support"
      ? !links.has(s.ctaUrl)
      : s.independent && s.origin
        ? !known.some(k => k.headline === s.headline || k.text === s.text)
        : !pages.has(s.sourceUrl),
  );
}
