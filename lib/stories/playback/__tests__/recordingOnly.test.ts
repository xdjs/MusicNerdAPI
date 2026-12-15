import { expect, it } from "vitest";
import { resolvePlaybackSubject } from "../resolvePlaybackSubject";

const artistId = "11111111-1111-4111-8111-111111111111";
const second = "22222222-2222-4222-8222-222222222222";
const recordingId = "33333333-3333-4333-8333-333333333333";
const artist = { provider: "apple" as const, id: "2" };
const track = { provider: "apple" as const, id: "7" };
const first = { artistId, recordingId, releaseId: null, position: 1, active: true };
const billing = [first, { ...first, artistId: second, position: 2 }];
const link = { artistId: second, confidence: "manual", conflict: false, recordingOnly: true };

it("requires an exact same-service pair and never promotes a recording link to an artist", () => {
  expect(resolvePlaybackSubject({ artist, track }, [link], billing)).toEqual({
    match: "recording",
    artistIds: [artistId, second],
    recordingId,
    releaseId: null,
  });
  expect(resolvePlaybackSubject({ artist, track }, [link], [])).toMatchObject({
    match: "unresolved",
    artistIds: [],
  });
  for (const q of [
    { artist },
    { track },
    { artist, track: { ...track, provider: "deezer" as const } },
  ]) {
    expect(resolvePlaybackSubject(q, [link], billing).artistIds).toEqual([]);
  }
});

it("keeps weak and conflicting identities out even with a recording link", () => {
  const input = { artist, track };
  for (const rows of [
    [link, link],
    [{ ...link, conflict: true }],
    [{ ...link, confidence: "medium" }],
  ]) {
    expect(resolvePlaybackSubject(input, rows, billing).artistIds).toEqual([]);
  }
  expect(resolvePlaybackSubject(input, [link], [first]).match).toBe("conflict");
  expect(resolvePlaybackSubject(input, [link], [...billing].reverse()).match).toBe("conflict");
});
