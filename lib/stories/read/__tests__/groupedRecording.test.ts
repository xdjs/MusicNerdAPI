import { beforeEach, expect, it, vi } from "vitest";
import { readQuerySchema } from "../schemas";
import { readRecordingStories } from "../readRecordingStories";
import {
  a,
  b,
  matched,
  track,
  album,
  artist,
  direct,
  broad,
  releaseId,
} from "../../playback/__tests__/selectPlaybackFixture";
vi.mock("../hasStoryReviews", () => ({ hasStoryReviews: async () => true }));
const m = vi.hoisted(() => ({ read: vi.fn(), resolve: vi.fn(), flat: vi.fn(() => []) }));
vi.mock("../../playback/matchPlaybackSlots", () => ({ matchPlaybackSlots: m.flat }));
vi.mock("@/lib/db/db", () => ({
  db: { transaction: (fn: (tx: unknown) => unknown) => fn({ execute: async () => [] }) },
}));
vi.mock("../../playback/loadPlaybackSubject", () => ({ loadPlaybackSubject: m.resolve }));
vi.mock("../loadStoryList", () => ({ loadStoryList: m.read }));
const cards = [track, album, artist, direct, broad].map(e => ({
  ...e,
  card: { ...e.card, text: e.card.kind + e.card.id },
}));
const read = async (options = {}) => {
  const result = await readRecordingStories(
    b,
    readQuerySchema.parse({ appleTrack: "1", groupBy: "scope", includeCredit: "true", ...options }),
  );
  if (!("stories" in result)) throw Error("Expected identified artist");
  return result;
};
beforeEach(() => {
  m.resolve.mockResolvedValue(matched);
  m.read.mockResolvedValue({ cards, credits: [] });
});
it("gives every co-primary their verified album fallback independently of track coverage", async () => {
  const result = await read({ seen: track.card.id, limit: "1" });
  expect(result).toMatchObject({
    artistId: b,
    artistIds: [a, b],
    credit: null,
    releaseId,
    stories: { track: [], album: [{ kind: "album" }], artist: [{ kind: "artist" }] },
  });
  expect(result.coverage).toContainEqual({ kind: "track", state: "available" });
});
it("discards another release and distinguishes direct and broader discovery", async () => {
  m.resolve.mockResolvedValue({ ...matched, releaseId: null });
  expect((await read({ discovery: "direct" })).stories).toMatchObject({
    track: [{ kind: "track" }],
    album: [],
    artist: [{ kind: "artist" }, { id: direct.card.id }],
  });
  expect((await read()).stories).toMatchObject({
    artist: [{ kind: "artist" }, { id: direct.card.id }, { id: broad.card.id }],
  });
});
it("keeps exact credit separate and missing coverage honest", async () => {
  const credit = { id: track.card.id, artistId: b, recordingId: matched.recordingId };
  m.read.mockResolvedValue({ cards: cards.slice(1), credits: [credit] });
  const result = await read();
  expect(result).toMatchObject({ stories: { track: [], album: [{ kind: "album" }] }, credit });
  expect(result.coverage).toContainEqual({ kind: "track", state: "missing" });
});
it("falls through missing track and album to a verified artist, even with just a credit", async () => {
  const credit = { id: track.card.id, artistId: b, recordingId: matched.recordingId };
  m.read.mockResolvedValue({ cards: cards.slice(2), credits: [credit] });
  for (const release of [releaseId, null]) {
    m.resolve.mockResolvedValue({ ...matched, releaseId: release });
    const result = await read();
    expect(result).toMatchObject({
      stories: {
        track: [],
        album: [],
        artist: [{ kind: "artist" }, { kind: "discovery" }, { kind: "discovery" }],
      },
      credit,
    });
    expect(result.coverage).toContainEqual({ kind: "track", state: "missing" });
  }
});

it("does not compute or substitute flat slots for a grouped read", async () => {
  m.flat.mockClear();
  await read();
  expect(m.flat).not.toHaveBeenCalled();
});
