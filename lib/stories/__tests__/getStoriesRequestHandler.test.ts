import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ artist: vi.fn(), current: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/readStoriesRequest", () => ({ readStoriesRequest: m.current }));
const { getStoriesRequestHandler } = await import("@/lib/stories/getStoriesRequestHandler");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const URL_ = `https://api.example/api/artist/${ARTIST}/stories/request`;
const get = (id = ARTIST, query = "") => getStoriesRequestHandler(new Request(URL_ + query), id);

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
    expect(m.current).toHaveBeenCalledWith(ARTIST, { track: null, album: null });
  });

  it("reports on the song and album in the query, and hands the same ones back", async () => {
    const res = await get(ARTIST, "?track=Song&album=The%20Record");
    const target = { track: "Song", album: "The Record" };
    expect(m.current).toHaveBeenCalledWith(ARTIST, target);
    expect((await res.json()).statusUrl).toBe(`${URL_}?track=Song&album=The+Record`);
  });

  it("400s on a title over 200 characters", async () => {
    expect((await get(ARTIST, `?album=${"x".repeat(201)}`)).status).toBe(400);
    expect(m.current).not.toHaveBeenCalled();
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
