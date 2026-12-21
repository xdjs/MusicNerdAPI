import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  artist: vi.fn(),
  current: vi.fn(),
  auth: vi.fn(),
  both: vi.fn(),
  move: vi.fn(),
  credited: vi.fn(),
}));
vi.mock("@/lib/auth/validateSignedInArtistRequest", () => ({
  validateSignedInArtistRequest: m.auth,
}));
vi.mock("@/lib/stories/readSongThenArtist", () => ({ readSongThenArtist: m.both }));
vi.mock("@/lib/stories/advanceSongThenArtist", () => ({ advanceSongThenArtist: m.move }));
vi.mock("@/lib/stories/creditedOnSong", () => ({ creditedOnSong: m.credited }));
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
  m.auth.mockImplementation(async (_request: Request, id: string) =>
    /^[0-9a-f-]{36}$/.test(id)
      ? { artistId: id, userId: "u1" }
      : NextResponse.json({ status: "error" }, { status: 400 }),
  );
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("getStoriesRequestHandler", () => {
  it("reports the state to a signed-in caller, with CORS", async () => {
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

  it("returns the sign-in error without reading anything", async () => {
    const unauthorized = NextResponse.json({ status: "error" }, { status: 401 });
    m.auth.mockResolvedValueOnce(unauthorized);
    expect(await get()).toBe(unauthorized);
    expect(m.current).not.toHaveBeenCalled();
    expect(m.move).not.toHaveBeenCalled();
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

  describe("for a song, then the artist", () => {
    const ISRC = "USABC2600001";
    const query = `?track=Song&isrc=${ISRC}&then=artist`;
    const target = { track: "Song", album: null };
    const read = { state: "none", parts: { song: {}, artist: {} }, stories: {} };
    const moved = { ...read, state: "researching" };

    beforeEach(() => {
      m.both.mockResolvedValue(read);
      m.move.mockResolvedValue(moved);
      m.credited.mockResolvedValue([{ id: "o1", name: "Other" }]);
    });

    it("lets a poll start the artist's turn, never the song's", async () => {
      const res = await get(ARTIST, query);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        status: "ok",
        artistId: ARTIST,
        ...moved,
        statusUrl: URL_ + query,
      });
      const [artist, about, may] = m.move.mock.calls[0];
      expect([artist, about, may.song]).toEqual([ARTIST, target, false]);
      expect(m.credited).not.toHaveBeenCalled();
      expect(await may.credits()).toEqual(["o1"]);
      expect(m.credited).toHaveBeenCalledWith(ARTIST, null, ISRC);
      expect(m.both).not.toHaveBeenCalled();
      expect(m.current).not.toHaveBeenCalled();
    });

    it("reports what there is when the cap keeps a poll from starting anything", async () => {
      m.move.mockResolvedValue(null);
      expect(await (await get(ARTIST, query)).json()).toMatchObject(read);
      expect(m.both).toHaveBeenCalledWith(ARTIST, target);
    });

    it("400s on a then that is not known, or with no track", async () => {
      for (const bad of ["?track=Song&then=album", "?then=artist", "?track=Song&isrc=nope"])
        expect((await get(ARTIST, bad)).status).toBe(400);
      expect(m.move).not.toHaveBeenCalled();
    });
  });
});
