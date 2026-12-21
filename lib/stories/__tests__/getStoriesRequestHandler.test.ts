import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ artist: vi.fn(), current: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/readStoriesRequest", () => ({ readStoriesRequest: m.current }));
const { getStoriesRequestHandler } = await import("@/lib/stories/getStoriesRequestHandler");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const URL_ = `https://api.example/api/artist/${ARTIST}/stories/request`;
const get = (id = ARTIST) => getStoriesRequestHandler(new Request(URL_), id);

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.artist.mockResolvedValue({ id: ARTIST });
  m.current.mockResolvedValue({ state: "researching", jobId: "j1" });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getStoriesRequestHandler", () => {
  it("reports the state, public and with CORS", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "ok",
      artistId: ARTIST,
      state: "researching",
      jobId: "j1",
      statusUrl: URL_,
    });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("400s on an id that is not a UUID", async () => {
    expect((await get("nope")).status).toBe(400);
    expect(m.current).not.toHaveBeenCalled();
  });

  it("404s on an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    expect((await get()).status).toBe(404);
  });

  it("500s when the read throws", async () => {
    m.current.mockRejectedValueOnce(new Error("db down"));
    expect((await get()).status).toBe(500);
  });
});
