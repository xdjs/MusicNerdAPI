import { expect, it } from "vitest";
import { playbackInventory } from "../playbackInventory";
import {
  matched,
  track,
  album,
  artist,
  direct,
  broad,
  input,
  a,
  b,
} from "../../playback/__tests__/selectPlaybackFixture";
it("keeps exact subjects and withholds unrelated artists, recordings and releases", () => {
  const items = [
    track,
    album,
    artist,
    direct,
    broad,
    { ...track, recordingId: a },
    { ...album, releaseId: b },
  ];
  expect(playbackInventory(input({ discovery: "direct" }), matched, items)).toEqual([
    track,
    album,
    artist,
    direct,
  ]);
  expect(
    playbackInventory(input({ discovery: "artist" }), { ...matched, match: "conflict" }, items),
  ).toEqual([]);
});
