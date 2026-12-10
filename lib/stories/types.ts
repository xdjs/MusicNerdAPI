/** One story, as `GET /api/artist/{id}/stories` returns it. */
export interface Story {
  id: string;
  order: number;
  kind: "artist" | "album" | "track" | "discovery" | "support";
  headline: string;
  text: string;
  source: { url: string; title: string } | null;
  imageUrl: string | null;
  cta: { label: string; url: string } | null;
}

/** An `artist_stories` row, as the read query selects it. */
export interface StoryRow {
  id: string;
  position: number;
  kind: string;
  headline: string;
  text: string;
  source_url: string | null;
  source_title: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_url: string | null;
}

/** Whose stories: the artist's, or one of their albums' or tracks'. */
export type StoryLevel = "artist" | "album" | "track";

/** What a read or regenerate is about: a track and/or album title, or neither for the artist. */
export interface StoryTarget {
  track: string | null;
  album: string | null;
}

/** An artist's stories at one level, newest first, and whether a new set is being made. */
export interface StoriesView {
  level: StoryLevel;
  generatedAt: string | null;
  regenerating: boolean;
  stories: Story[];
}
