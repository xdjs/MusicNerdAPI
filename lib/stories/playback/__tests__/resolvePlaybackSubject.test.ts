import { expect, it } from "vitest";
import { resolvePlaybackSubject } from "../resolvePlaybackSubject";
import { playbackSchema } from "../schemas";

const artistId = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const recordingId = "33333333-3333-4333-8333-333333333333";
const releaseId = "44444444-4444-4444-8444-444444444444";
const alias = { provider: "apple", id: "6" };
const track = { provider: "apple", id: "7" };
const request = playbackSchema.parse({ artist: alias, track, fallback: "artist" });
const known = { artistId: b, confidence: "manual", conflict: false };
const first = { artistId, recordingId, releaseId, position: 1, active: true };
const second = { ...first, artistId: b, position: 2 };

it("retains all primary artists in billing order, even for a secondary request", () => {
  expect(resolvePlaybackSubject(request, [known], [first, second])).toEqual({
    match: "recording",
    recordingId,
    releaseId,
    artistIds: [artistId, b],
  });
  expect(resolvePlaybackSubject(playbackSchema.parse({ track }), [], [first])).toMatchObject({
    match: "recording",
    artistIds: [artistId],
  });
});
it("resolves a profile or permits artist fallback only on an unknown recording", () => {
  expect(resolvePlaybackSubject(request, [known], [])).toEqual({
    match: "artist",
    recordingId: null,
    releaseId: null,
    artistIds: [b],
  });
  expect(
    resolvePlaybackSubject(
      playbackSchema.parse({ artist: alias }),
      [{ ...known, confidence: "high" }],
      [],
    ).match,
  ).toBe("artist");
  expect(resolvePlaybackSubject(playbackSchema.parse({ track }), [], []).match).toBe("unresolved");
  for (const aliases of [
    [],
    [{ ...known, confidence: "low" }],
    [{ ...known, confidence: "medium" }],
  ]) {
    expect(resolvePlaybackSubject(request, aliases, [first, second])).toMatchObject({
      match: "unresolved",
      artistIds: [],
    });
  }
});
it("never falls back around a conflict, invalid row, expired review or billing gap", () => {
  for (const aliases of [
    [{ ...known, conflict: true }],
    [known, known],
    [{ ...known, artistId: "broken" }],
  ]) {
    expect(resolvePlaybackSubject(request, aliases, [])).toMatchObject({
      match: "conflict",
      artistIds: [],
    });
  }
  for (const rows of [
    [first],
    [second],
    [first, { ...second, active: false }],
    [first, null],
    [first, { ...second, recordingId: b }],
    [first, { ...second, releaseId: null }],
    [first, first],
    [{ ...first, artistId: b }, second],
  ]) {
    expect(resolvePlaybackSubject(request, [known], rows)).toMatchObject({
      match: "conflict",
      artistIds: [],
      recordingId: null,
    });
  }
});
