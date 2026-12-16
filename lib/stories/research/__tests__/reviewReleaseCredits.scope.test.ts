import { expect, it } from "vitest";
import { a, b } from "./fixture";

import {
  album,
  track,
  listing,
  song,
  binding,
  clock,
  html,
  record,
  outer,
  scope,
  read,
} from "./reviewReleaseCreditsFixture";

it("requires current approval for the same artist, ordered placement and exact URL", () => {
  for (const update of [
    { artistId: b },
    { recordingId: b },
    { releaseId: b },
    { durationMs: 147000 },
    { durationMs: 145000 },
    { reviewedAt: "2026-12-13T00:00:00Z" },
    { validUntil: clock.toISOString() },
    { verifiedAlbum: album + "?page=1" },
  ]) {
    expect(read(record, outer, { ...binding, ...update })).toBeNull();
  }
  for (const change of [
    { status: 404 },
    { resolvedUrl: track + "?action=download" },
    { resolvedUrl: track + "-remix" },
    { html: record.html + record.html },
    { html: html({ ...song, "@id": track + "-remix" }) },
    { html: "junk" },
    { html: "x".repeat(1000001) },
  ]) {
    expect(read({ ...record, ...change })).toBeNull();
  }
  expect(read(record, { ...outer, html: html(listing) })).toBeNull();
  expect(read(record, { ...outer, resolvedUrl: album + "-deluxe" })).toBeNull();
  expect(
    read(record, outer, binding, {
      ...scope,
      target: { ...scope.target, artists: [{ id: a, name: "Day One", recordingConflict: true }] },
    }),
  ).toBeNull();
  expect(read(record, outer, binding, { state: "covered" })).toBeNull();
  expect(read(record, outer, binding, { ...scope, missing: ["artist"] })).toBeNull();
});
