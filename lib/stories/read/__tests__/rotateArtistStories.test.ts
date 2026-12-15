import { expect, it } from "vitest";
import {
  a,
  b,
  matched,
  make,
  artist,
  more,
  track,
  album,
} from "../../playback/__tests__/selectPlaybackFixture";
import { mergeReadCards } from "../mergeReadCards";
import { rotateArtistStories } from "../rotateArtistStories";
import { selectPlayback } from "../../playback/selectPlayback";
import type { VerifiedEdition } from "../../playback/types";

const later = make("artist", 7, "artist", b);
const extra = make("artist", 8, "artist", b);
const listing = (items: VerifiedEdition[]) => items.map(item => mergeReadCards([], [item], [])[0]);

it("takes turns per format, skips absent acts and keeps the other story slots", () => {
  const compact = (item: VerifiedEdition): VerifiedEdition => ({ ...item, format: "compact" });
  const mixed = [track, later, compact(extra), album, extra, artist, compact(more), more];
  const original = listing(mixed);
  const order = rotateArtistStories(original, mixed, ["absent", a, b]);
  expect(order).toEqual(
    listing([track, artist, compact(more), album, later, more, compact(extra), extra]),
  );
  expect(original).toEqual(listing(mixed));
  expect(order.every(c => original.includes(c))).toBe(true);
});

it("leaves missing ownership and non-artist scopes alone", () => {
  const unavailable = make("artist", 9);
  const specific = make("artist", 10, "recording");
  const all = [later, unavailable, specific, artist];
  expect(rotateArtistStories(listing(all), [later, specific, artist], [a, b])).toEqual(
    listing([artist, unavailable, specific, later]),
  );
  expect(rotateArtistStories(listing(all), all, [b])).toEqual(listing(all));
});

it("does not bring back a suppressed fact or spend a turn on an ineligible image", () => {
  const shown = [later, artist, more];
  const rotated = rotateArtistStories(listing(shown), shown, matched.artistIds);
  const request = {
    kinds: ["track"] as const,
    format: "standard" as const,
    discovery: "direct" as const,
    limit: 1,
    seen: [artist.card.id],
    requireImage: false,
    includeCredit: false,
    fallback: "artist" as const,
  };
  const result = selectPlayback(request, matched, rotated);
  expect(result.stories.map(s => s.id)).toEqual([later.card.id]);
  expect(result.coverage).toEqual([{ kind: "track", state: "missing" }]);
  expect(selectPlayback({ ...request, requireImage: true }, matched, rotated).stories).toEqual([]);
});
