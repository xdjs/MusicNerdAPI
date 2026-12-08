/** A page a story may cite, numbered as the writer sees it. `text` is empty until read. */
export interface StoryCitation {
  index: number;
  url: string;
  title: string;
  text: string;
  image: string | null;
}

/** One story as the writer returns it, before any check. */
export interface StoryDraft {
  kind: "artist" | "discovery";
  headline: string;
  text: string;
  citIndex: number;
  recommendedArtist: string | null;
}

/** What the writer works from. */
export interface StoryResearch {
  artistName: string;
  /** The artist's Lore, with its [n] citation markers; empty when there is none. */
  lore: string;
  citations: StoryCitation[];
}

/** A `stories_generate` job's state between its two slices. */
export interface StoriesJobState {
  phase?: "check";
  research?: StoryResearch;
  drafts?: StoryDraft[];
}

/** A story ready to save, in `artist_stories` column order (position comes from the list). */
export interface NewStory {
  kind: "artist" | "discovery" | "support";
  headline: string;
  text: string;
  sourceUrl: string | null;
  sourceTitle: string | null;
  imageUrl: string | null;
  ctaLabel: string | null;
  ctaUrl: string | null;
}
