import type { Story, StoryRow } from "@/lib/stories/types";

/**
 * An `artist_stories` row as the API returns it. The table's checks guarantee a
 * source on artist and discovery stories and a button on support stories.
 *
 * @param row - The row.
 * @returns The story.
 */
export function toStory(row: StoryRow): Story {
  return {
    id: row.id,
    order: row.position,
    kind: row.kind as Story["kind"],
    headline: row.headline,
    text: row.text,
    source:
      row.source_url && row.source_title ? { url: row.source_url, title: row.source_title } : null,
    imageUrl: row.image_url,
    cta: row.cta_label && row.cta_url ? { label: row.cta_label, url: row.cta_url } : null,
  };
}
