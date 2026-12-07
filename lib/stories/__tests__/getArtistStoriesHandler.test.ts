import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ artist: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/readArtistStories", () => ({ readArtistStories: m.read }));
const { getArtistStoriesHandler } = await import("@/lib/stories/getArtistStoriesHandler");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const view = { generatedAt: null, regenerating: false, stories: [] };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.artist.mockResolvedValue({ id: ARTIST });
  m.read.mockResolvedValue(view);
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getArtistStoriesHandler", () => {
  it("returns the artist's stories, public and with CORS", async () => {
    const res = await getArtistStoriesHandler(ARTIST);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", artistId: ARTIST, ...view });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("400s on an id that is not a UUID", async () => {
    const res = await getArtistStoriesHandler("nope");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ status: "error", error: "artistId must be a UUID" });
  });

  it("404s on an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    const res = await getArtistStoriesHandler(ARTIST);
    expect(res.status).toBe(404);
    expect(m.read).not.toHaveBeenCalled();
  });

  it("500s when the read fails", async () => {
    m.read.mockRejectedValueOnce(new Error("db"));
    expect((await getArtistStoriesHandler(ARTIST)).status).toBe(500);
  });
});
