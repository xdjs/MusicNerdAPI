import { playbackSchema } from "../schemas";
import type { PlaybackKind, Subject, VerifiedEdition } from "../types";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const recordingId = "33333333-3333-4333-8333-333333333333";
const releaseId = "44444444-4444-4444-8444-444444444444";
const matched: Subject = { match: "recording", artistIds: [a, b], recordingId, releaseId };
const unknown: Subject = { match: "artist", artistIds: [a], recordingId: null, releaseId: null };
const make = (
  kind: PlaybackKind,
  n: number,
  scope: "artist" | "recording" | "release" = "artist",
  artistId = a,
): VerifiedEdition => {
  const id = "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
  const url = "https://artist.example/" + n;
  const common = { url, headline: "H", text: "Body" };
  return {
    recordingId: scope === "recording" ? recordingId : null,
    releaseId: scope === "release" ? releaseId : null,
    format: "standard",
    card: {
      id,
      kind,
      artistId,
      scope,
      headline: common.headline,
      text: common.text,
      imageUrl: null,
      cta: null,
      source: {
        url,
        title: "Article",
        attribution: "page",
        citation: { version: 1, ...common, excerpt: "a".repeat(40) },
      },
    },
  };
};
const artist = make("artist", 1);
const more = make("artist", 2);
const track = make("track", 3, "recording", b);
const album = make("album", 4, "release");
const direct = make("discovery", 5, "recording");
const broad = make("discovery", 6);
const input = (o: object = {}) =>
  playbackSchema.parse({ track: { provider: "apple", id: "8" }, ...o });

export {
  a,
  b,
  recordingId,
  releaseId,
  matched,
  unknown,
  make,
  artist,
  more,
  track,
  album,
  direct,
  broad,
  input,
};
