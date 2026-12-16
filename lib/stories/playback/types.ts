import type { Story } from "../types";
import type { z } from "zod";
import type { playbackSchema, editionSchema, playbackSourceSchema } from "./schemas";

export type PlaybackRequest = z.infer<typeof playbackSchema>;
export type PlaybackKind = PlaybackRequest["kinds"][number];

export type Subject = {
  match: "artist" | "recording" | "unresolved" | "conflict";
  artistIds: string[];
  recordingId: string | null;
  releaseId: string | null;
};

export type VerifiedEdition = {
  recordingId: string | null;
  releaseId: string | null;
  format: PlaybackRequest["format"];
  card: {
    id: string;
    artistId: string;
    kind: PlaybackKind;
    scope: "artist" | "recording" | "release";
    headline: string;
    text: string;
    imageUrl: string | null;
    cta: { label: "Play"; url: string } | null;
    source: {
      url: string;
      attribution: PlaybackSource["attribution"];
      title: string;
      citation: { version: 1; headline: string; text: string; url: string; excerpt: string };
    };
  };
};

export type EditionRow = z.infer<typeof editionSchema>;
export type PlaybackSource = z.infer<typeof playbackSourceSchema>;

export type StorySelection<K extends Story["kind"] = Story["kind"]> = Pick<
  PlaybackRequest,
  "discovery" | "format" | "limit" | "fallback" | "seen" | "includeCredit" | "requireImage"
> & { kinds: readonly K[] };
