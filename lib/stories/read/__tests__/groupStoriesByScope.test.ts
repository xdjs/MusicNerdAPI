import { expect, it } from "vitest";
import { groupStoriesByScope } from "../groupStoriesByScope";
import { readQuerySchema } from "../schemas";
import {
  track,
  album,
  artist,
  direct,
  broad,
} from "../../playback/__tests__/selectPlaybackFixture";
import type { ReadCard } from "../types";
const entry = (e: typeof track, text: string): ReadCard => ({
  ...e,
  createdAt: "2026-12-01",
  card: { ...e.card, text },
});
const q = readQuerySchema.parse({ appleTrack: "123", groupBy: "scope" });
it("keeps three independent levels, with real passages ahead of labeled discovery", () => {
  const samePage = { ...album, card: { ...album.card, source: track.card.source } };
  const items = [
    entry(direct, "First session"),
    entry(artist, "Debut"),
    entry(track, "Recording"),
    entry(samePage, "Order"),
    entry(broad, "  first    SESSION  "),
  ];
  expect(groupStoriesByScope(items, q)).toMatchObject({
    track: [{ text: "Recording" }],
    album: [{ text: "Order" }],
    artist: [{ text: "Debut" }, { kind: "discovery", text: "First session" }],
  });
  expect(groupStoriesByScope(items, { ...q, limit: 1 }).artist).toHaveLength(1);
  expect(groupStoriesByScope(items, { ...q, seen: [direct.card.id] }).artist).toHaveLength(1);
  expect(groupStoriesByScope(items, { ...q, requireImage: true })).toEqual({
    track: [],
    album: [],
    artist: [],
  });
});
it("never upgrades an unbound credit, off-level track or support link", () => {
  const item = entry(track, "Not a track");
  const support = entry(artist, "Tour");
  expect(
    groupStoriesByScope(
      [
        { ...item, recordingId: null },
        { ...support, card: { ...support.card, kind: "support" } },
      ],
      q,
    ),
  ).toEqual({ track: [], album: [], artist: [] });
});
