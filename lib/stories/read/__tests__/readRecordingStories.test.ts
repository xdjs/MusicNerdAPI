import { hasStoryReviews } from "../hasStoryReviews";
import { beforeEach, it, expect, vi } from "vitest";
import {
  a,
  b,
  matched,
  track,
  releaseId,
  recordingId,
} from "../../playback/__tests__/selectPlaybackFixture";
import { readRecordingStories } from "../readRecordingStories";
import { readQuerySchema } from "../schemas";
const m = vi.hoisted(() => ({
  transaction: vi.fn(),
  provider: vi.fn(),
  canonical: vi.fn(),
  list: vi.fn(),
  job: vi.fn(),
}));
vi.mock("@/lib/db/db", () => ({ db: { transaction: m.transaction } }));
vi.mock("../../playback/loadPlaybackSubject", () => ({ loadPlaybackSubject: m.provider }));
vi.mock("../loadRecordingSubject", () => ({ loadRecordingSubject: m.canonical }));
vi.mock("../loadStoryList", () => ({ loadStoryList: m.list }));
vi.mock("../isGeneratingStories", () => ({ isGeneratingStories: m.job }));
vi.mock("../hasStoryReviews", () => ({ hasStoryReviews: vi.fn(async () => true) }));
const tx = { execute: vi.fn() };
const q = readQuerySchema.parse({ appleTrack: "123", kinds: "track,support" });
const story = {
  id: track.card.id,
  kind: "track",
  headline: "A song",
  text: "An extra line.",
  imageUrl: null,
  source: { url: "https://site.example", title: "A page" },
  cta: null,
};
const card = { ...track, card: story, createdAt: "2026-12-01" };
const call = (id = b) => readRecordingStories(id, q);
beforeEach(() => {
  vi.clearAllMocks();
  m.transaction.mockImplementation(async callback => callback(tx));
  m.provider.mockResolvedValue(matched);
  m.canonical.mockResolvedValue(matched);
  m.list.mockResolvedValue({
    cards: [
      card,
      {
        ...card,
        recordingId: null,
        card: {
          ...story,
          id: a,
          kind: "support",
          source: null,
          cta: { label: "Tour", url: "https://music.example" },
        },
      },
    ],
    credits: [],
  });
  m.job.mockResolvedValue(false);
});
it("shares one repeatable read for identity, publication, job and story list", async () => {
  const actual = await call();
  expect(actual).toMatchObject({
    artistId: b,
    artistIds: [a, b],
    generating: false,
    releaseId,
    recordingId,
    stories: [story, { id: a, kind: "support" }],
    coverage: [
      { kind: "track", state: "available" },
      { kind: "support", state: "available" },
    ],
  });
  expect(m.provider).toHaveBeenCalledWith(tx, {
    artist: { provider: "musicnerd", id: b },
    track: { provider: "apple", id: "123" },
  });
  expect(m.transaction.mock.calls[0][1]).toEqual({
    isolationLevel: "repeatable read",
    accessMode: "read only",
  });
  expect(m.job).toHaveBeenCalledWith(tx, b);
  expect(m.list).toHaveBeenCalledWith(tx, b, matched, null);
  expect(m.job.mock.invocationCallOrder[0]).toBeLessThan(m.list.mock.invocationCallOrder[0]);
});
it("serves canonical IDs without a service and computes coverage before seen", async () => {
  const result = await readRecordingStories(
    a,
    readQuerySchema.parse({
      recordingId,
      releaseId,
      seen: story.id,
      kinds: "track",
      includeCredit: "true",
    }),
  );
  expect(result).toMatchObject({
    artistId: a,
    artistIds: [a, b],
    stories: [],
    credit: null,
    coverage: [{ kind: "track", state: "available" }],
  });
  expect(m.provider).not.toHaveBeenCalled();
  expect(m.canonical).toHaveBeenCalledWith(tx, a, recordingId, releaseId);
});
it.each(["unresolved", "conflict"])("does no lookups or paid work on %s", async match => {
  m.provider.mockResolvedValueOnce({ match, artistIds: [], recordingId: null, releaseId: null });
  expect(await call()).toEqual({ match });
  expect(m.job).not.toHaveBeenCalled();
  expect(m.list).not.toHaveBeenCalled();
});
it("resolves a supplied artist without claiming the song or a credit when no placement exists", async () => {
  const match = { match: "artist", artistIds: [b], recordingId: null, releaseId: null };
  m.provider.mockResolvedValueOnce(match);
  m.list.mockResolvedValueOnce({
    cards: [{ ...card, card: { ...story, kind: "artist" }, recordingId: null }],
    credits: [],
  });
  const result = await readRecordingStories(
    b,
    readQuerySchema.parse({
      appleTrack: "999",
      kinds: "track",
      fallback: "artist",
      includeCredit: "true",
    }),
  );
  expect(result).toMatchObject({
    ...match,
    artistId: b,
    stories: [{ kind: "artist" }],
    coverage: [{ kind: "track", state: "unresolved" }],
    credit: null,
  });
  expect(m.provider).toHaveBeenCalledWith(tx, {
    artist: { provider: "musicnerd", id: b },
    track: { provider: "apple", id: "999" },
  });
  expect(m.job).toHaveBeenCalledWith(tx, b);
});

it("keeps exact reads off a title-only installation", async () => {
  vi.mocked(hasStoryReviews).mockResolvedValueOnce(false);
  expect(await call()).toEqual({ match: "unavailable" });
  expect(m.provider).not.toHaveBeenCalled();
  expect(m.list).not.toHaveBeenCalled();
});
