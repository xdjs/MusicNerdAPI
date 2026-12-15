import { beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/artists/route";
import {
  a,
  b,
  recordingId,
  releaseId,
} from "../../stories/playback/__tests__/selectPlaybackFixture";
const m = vi.hoisted(() => ({ execute: vi.fn(), search: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/stories/read/hasStoryReviews", () => ({ hasStoryReviews: vi.fn(async () => true) }));
vi.mock("@/lib/db/db", () => ({ db: { transaction: m.transaction } }));
vi.mock("../listArtists", () => ({ listArtists: m.search }));
const get = (q: string) => GET(new Request("https://example.test/api/artists?" + q));
const mapping = [{ artistId: b, confidence: "high", conflict: false }];
const billing = [a, b].map((artistId, i) => ({
  artistId,
  recordingId,
  releaseId,
  position: i + 1,
  active: true,
}));
beforeEach(() => {
  vi.resetAllMocks();
  m.transaction.mockImplementation(cb => cb({ execute: m.execute }));
});
it.each(["apple", "deezer", "spotify"])(
  "uses the linked second primary without reordering %s",
  async name => {
    const id = name === "spotify" ? "aB".repeat(11) : "123";
    m.execute.mockResolvedValueOnce(mapping).mockResolvedValueOnce(billing);
    const res = await get(name + "Track=" + id + "&" + name + "Artist=" + id);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).toEqual({
      status: "ok",
      artistId: b,
      artists: [{ id: a }, { id: b }],
      match: "recording",
      recordingId,
      releaseId,
    });
    expect(m.search).not.toHaveBeenCalled();
    expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "repeatable read",
      accessMode: "read only",
    });
  },
);
it("returns only the verified artist on an unknown track, or the first primary without a hint", async () => {
  m.execute.mockResolvedValueOnce(mapping).mockResolvedValueOnce([]).mockResolvedValueOnce(billing);
  expect(await (await get("appleTrack=11&appleArtist=123")).json()).toEqual({
    status: "ok",
    artistId: b,
    artists: [{ id: b }],
    match: "artist",
    recordingId: null,
    releaseId: null,
  });
  expect(await (await get("appleTrack=11")).json()).toMatchObject({
    artistId: a,
    artists: [{ id: a }, { id: b }],
  });
});
it("holds missing links separately from contradictions and never falls through to a search", async () => {
  m.execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(billing)
    .mockResolvedValueOnce(mapping)
    .mockResolvedValueOnce(billing.slice(0, 1))
    .mockResolvedValueOnce([])
    .mockRejectedValueOnce(Error("internal"));
  for (const [status, artist] of [
    [404, true],
    [409, true],
    [404, false],
    [503, false],
  ] as const) {
    const res = await get(artist ? "appleTrack=1&appleArtist=2" : "appleTrack=1");
    expect(res.status).toBe(status);
    expect(await res.json()).not.toHaveProperty("artistId");
  }
  expect(m.search).not.toHaveBeenCalled();
});
it.each([
  "name=Wrong&appleTrack=1",
  "appleArtist=2",
  "spotifyTrack=bad",
  "deezerTrack=1&spotifyArtist=abc",
  "appleTrack=3&deezerTrack=1",
  "appleTrack=4&seen=1",
  "appleTrack=03",
  "appleTrack=2&appleTrack=2",
  "appleTrack=1&readOnly=false",
])("rejects mixed selectors before any lookup %s", async query => {
  expect((await get(query)).status).toBe(400);
  expect(m.search).not.toHaveBeenCalled();
  expect(m.transaction).not.toHaveBeenCalled();
});
it("reports an unavailable recording catalog before attempting a placement lookup", async () => {
  const { hasStoryReviews } = await import("@/lib/stories/read/hasStoryReviews");
  vi.mocked(hasStoryReviews).mockResolvedValueOnce(false);
  const res = await get("appleTrack=123");
  expect(res.status).toBe(503);
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(m.execute).not.toHaveBeenCalled();
  expect(m.search).not.toHaveBeenCalled();
});
