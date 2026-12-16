import { expect, it } from "vitest";
import { selectPlayback } from "../selectPlayback";
import {
  matched,
  unknown,
  artist,
  more,
  track,
  album,
  direct,
  broad,
  input,
} from "./selectPlaybackFixture";

it("selects exact contexts across primary billing with ordered rounds, enforcing direct discovery", () => {
  const r = selectPlayback(input({ limit: 6 }), matched, [
    artist,
    more,
    broad,
    track,
    direct,
    album,
  ]);
  expect(r.stories.map(x => x.id)).toEqual([
    track.card.id,
    artist.card.id,
    direct.card.id,
    more.card.id,
  ]);
  expect(r.coverage.map(c => c.state)).toEqual(["available", "available", "available"]);
  expect(r).not.toHaveProperty("releaseId");
  expect(
    selectPlayback(input({ kinds: ["discovery", "album"], discovery: "artist" }), matched, [
      broad,
      album,
    ]).stories,
  ).toEqual([broad.card, album.card]);
});
it("keeps missing and unresolved visible even with artist fallback", () => {
  const q = input({ kinds: ["track"], fallback: "artist" });
  for (const [subject, state] of [
    [matched, "missing"],
    [unknown, "unresolved"],
  ] as const) {
    const result = selectPlayback(q, subject, [artist, more, broad]);
    expect(result.stories).toEqual([artist.card]);
    expect(result.coverage).toEqual([{ kind: "track", state }]);
  }
  expect(selectPlayback(input({ kinds: ["track"] }), unknown, [artist]).stories).toEqual([]);
  expect(
    selectPlayback(input({ kinds: ["discovery"], fallback: "artist" }), matched, [artist, broad])
      .stories,
  ).toEqual([]);
});
it("keeps suppressed cards out without buying another search or silently widening scope", () => {
  for (const option of [{ seen: [track.card.id] }, { format: "compact" }, { requireImage: true }]) {
    const r = selectPlayback(input({ kinds: ["track"], fallback: "artist", ...option }), matched, [
      track,
      artist,
    ]);
    expect(r.stories).toEqual([]);
    expect(r.coverage[0].state).toBe("available");
  }
  const compact = { ...artist, format: "compact" as const };
  expect(
    selectPlayback(input({ kinds: ["artist"], format: "compact" }), matched, [compact]).stories,
  ).toEqual([artist.card]);
  expect(
    selectPlayback(input({ kinds: ["artist"], limit: 1 }), matched, [artist, more]).stories,
  ).toEqual([artist.card]);
  expect(selectPlayback(input(), matched, [artist, artist]).stories).toEqual([artist.card]);
});
