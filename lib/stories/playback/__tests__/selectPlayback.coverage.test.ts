import { expect, it } from "vitest";
import { selectPlayback } from "../selectPlayback";
import {
  a,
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
} from "./selectPlaybackFixture";

it("ignores an unrelated recording, release or artist even in a malformed loader result", () => {
  const impossible = [
    { ...track, recordingId: a },
    { ...album, releaseId: a },
    make("artist", 9, "artist", releaseId),
  ];
  expect(
    selectPlayback(input({ kinds: ["track", "album", "artist"] }), matched, impossible).stories,
  ).toEqual([]);
  expect(
    selectPlayback(
      input({ fallback: "artist" }),
      { ...unknown, match: "conflict", artistIds: [] },
      [artist, track],
    ).stories,
  ).toEqual([]);
  expect(
    selectPlayback(input({ kinds: ["album"] }), { ...matched, releaseId: null }, [album])
      .coverage[0].state,
  ).toEqual("unresolved");
  expect(selectPlayback(input(), unknown, [direct, artist, track, broad]).stories).toEqual([
    artist.card,
  ]);
});
it("keeps artist, recording and discovery coverage when there is a different artist page", () => {
  const shared = { ...track, card: { ...track.card, source: artist.card.source } };
  const result = selectPlayback(input({ kinds: ["artist", "track", "discovery"] }), matched, [
    artist,
    more,
    shared,
    direct,
  ]);
  expect(result.stories.map(s => s.id)).toEqual([more.card.id, shared.card.id, direct.card.id]);
  expect(
    selectPlayback(input({ kinds: ["artist", "track", "discovery"], limit: 1 }), matched, [
      artist,
      more,
      shared,
      direct,
    ]).stories,
  ).toEqual([artist.card]);
});
