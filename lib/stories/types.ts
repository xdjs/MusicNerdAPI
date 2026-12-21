/** One story, as `GET /api/artist/{id}/stories` returns it. */
export interface Story {
  id: string;
  kind: "artist" | "album" | "track" | "discovery" | "support";
  headline: string;
  text: string;
  source: { url: string; title: string } | null;
  imageUrl: string | null;
  cta: { label: string; url: string } | null;
  /** Present and true when another artist owns the story and it is linked to this one. */
  linked?: true;
}

/** An `stories` row, as the read query selects it. */
export interface StoryRow {
  id: string;
  kind: string;
  headline: string;
  text: string;
  source_url: string | null;
  source_title: string | null;
  image_url: string | null;
  cta_label: string | null;
  cta_url: string | null;
  /** Another artist owns the story; it is linked to the artist being read. */
  linked?: boolean | null;
}

/** Whose stories: the artist's, or one of their albums' or tracks'. */
export type StoryLevel = "artist" | "album" | "track";

/** What a read or generate request is about: a track and/or album title, or neither for the artist. */
export interface StoryTarget {
  track: string | null;
  album: string | null;
}

/** The stories read, newest first, and whether more are being generated. */
export interface StoriesView {
  generating: boolean;
  stories: Story[];
}

/** The lists a stories read returns, and whether a job is adding more. */
export interface GroupedStories {
  generating: boolean;
  stories: Record<StoryLevel, Story[]>;
  support?: Story;
}

/** Where stories stand for `/api/artist/{id}/stories/request`: ready with them, researching,
 *  researched with nothing reliable found (`none`), failed, or not started. A request about
 *  a song or album carries the lists in every state. */
export type StoriesRequest =
  | ({ state: "ready" } & GroupedStories)
  | { state: "researching" | "none" | "failed"; jobId: string; stories?: GroupedStories["stories"] }
  | { state: "not_started"; stories?: GroupedStories["stories"] };

/** Another Music Nerd artist credited on the song a request names. */
export interface StoryCredit {
  id: string;
  name: string;
}

/** One half of a "song, then the artist" request. `waiting` is behind the artist's one live
 *  job; `unconfirmed` is a song no music service confirms as this artist's with that title. */
export type StoriesPart =
  | { state: "ready" | "not_started" | "waiting" | "unconfirmed" }
  | { state: "researching" | "none" | "failed"; jobId: string };

/** Where a "song, then the artist" request stands: each half in `parts`, and over both in
 *  `state`, which is `researching` for as long as either half is being worked on or waiting. */
export interface SongThenArtist extends GroupedStories {
  state: "ready" | "researching" | "none" | "failed" | "not_started";
  parts: { song: StoriesPart; artist: StoriesPart };
}
