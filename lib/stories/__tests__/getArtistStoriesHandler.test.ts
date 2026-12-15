import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ artist: vi.fn(), read: vi.fn(), recording: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));
vi.mock("../read/readRecordingStories", () => ({ readRecordingStories: m.recording }));
const { getArtistStoriesHandler } = await import("@/lib/stories/getArtistStoriesHandler");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const view = { generating: false, stories: [] };
const NONE = { track: null, album: null };
const get = (id: string, query = "") =>
  getArtistStoriesHandler(new Request(`https://api/x${query}`), id);

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.artist.mockResolvedValue({ id: ARTIST });
  m.read.mockResolvedValue(view);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getArtistStoriesHandler", () => {
  it("returns the artist's stories, public and with CORS", async () => {
    const res = await get(ARTIST);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", artistId: ARTIST, ...view });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(m.read).toHaveBeenCalledWith(ARTIST, NONE);
  });

  it("passes the track and album from the query", async () => {
    await get(ARTIST, "?track=%20Bilongo%20&album=Puerta%20del%20Sur");
    expect(m.read).toHaveBeenCalledWith(ARTIST, { track: "Bilongo", album: "Puerta del Sur" });
  });

  it("400s on a title over 200 characters", async () => {
    const res = await get(ARTIST, `?track=${"x".repeat(201)}`);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      status: "error",
      error: "track and album must be at most 200 characters",
    });
    expect(m.read).not.toHaveBeenCalled();
  });

  it("400s on an id that is not a UUID", async () => {
    const res = await get("nope");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ status: "error", error: "artistId must be a UUID" });
  });

  it("404s on an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    const res = await get(ARTIST);
    expect(res.status).toBe(404);
    expect(m.read).not.toHaveBeenCalled();
  });

  it("500s when the read fails", async () => {
    m.read.mockRejectedValueOnce(new Error("db"));
    expect((await get(ARTIST)).status).toBe(500);
  });
});
it("returns the same flat envelope for a matched recording, without queuing research", async () => {
  const data = {
    ...view,
    artistId: ARTIST,
    artistIds: [ARTIST],
    match: "recording",
    recordingId: ARTIST,
    releaseId: null,
    coverage: [],
  };
  m.recording.mockResolvedValueOnce(data);
  const res = await get(ARTIST, "?appleTrack=101&limit=1");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok", ...data });
  expect(m.read).not.toHaveBeenCalled();
  expect(res.headers.get("cache-control")).toBe("no-store");
});
it.each([
  ["unresolved", 404],
  ["conflict", 409],
] as const)(
  "reports %s, withholds substitute stories and prevents caching",
  async (match, status) => {
    m.recording.mockResolvedValueOnce({ match });
    const res = await get(ARTIST, "?recordingId=" + ARTIST + "&fallback=artist");
    expect(res.status).toBe(status);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(await res.json()).not.toHaveProperty("stories");
  },
);
it("validates all options first and keeps failed reads distinct from empty pages", async () => {
  const error = await get(ARTIST, "?track=Song&appleTrack=101");
  expect(error.status).toBe(400);
  expect(m.artist).not.toHaveBeenCalled();
  m.recording.mockRejectedValueOnce(Error("sensitive storage detail"));
  const res = await get(ARTIST, "?appleTrack=101");
  expect(res.status).toBe(500);
  expect(await res.text()).not.toContain("sensitive");
});

it("does not misreport an unavailable recording catalog as no stories", async () => {
  m.recording.mockResolvedValue({ match: "unavailable" });
  const res = await get(ARTIST, "?appleTrack=123");
  expect(res.status).toBe(503);
  expect(res.headers.get("cache-control")).toBe("no-store");
  expect(m.read).not.toHaveBeenCalled();
});
