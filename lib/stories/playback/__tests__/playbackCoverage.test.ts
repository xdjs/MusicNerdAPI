import { expect, it } from "vitest";
import { playbackCoverage } from "../playbackCoverage";
import { input, matched, artist, album, track, unknown } from "./selectPlaybackFixture";

it("uses one scoped inventory for archive coverage before image, format and seen filters", () => {
  const selection = input({
    kinds: ["track", "album", "artist"],
    seen: [track.card.id],
    format: "compact",
    requireImage: true,
  });
  const wrong = { ...album, releaseId: track.recordingId };
  const result = playbackCoverage(selection, matched, [wrong, artist, track]);
  expect(result.inventory).toEqual([artist, track]);
  expect(result.coverage).toEqual([
    { kind: "track", state: "available" },
    { kind: "album", state: "missing" },
    { kind: "artist", state: "available" },
  ]);
  expect(playbackCoverage(selection, unknown, [track, album, artist])).toEqual({
    inventory: [artist],
    coverage: [
      { kind: "track", state: "unresolved" },
      { kind: "album", state: "unresolved" },
      { kind: "artist", state: "available" },
    ],
  });
});
