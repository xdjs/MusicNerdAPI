import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  validate: vi.fn(),
  artist: vi.fn(),
  current: vi.fn(),
  limit: vi.fn(),
  queue: vi.fn(),
  verify: vi.fn(),
}));
vi.mock("@/lib/stories/verifiedSongTitle", () => ({ verifiedSongTitle: m.verify }));
vi.mock("@/lib/auth/validateSignedInArtistRequest", () => ({
  validateSignedInArtistRequest: m.validate,
}));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/readStoriesRequest", () => ({ readStoriesRequest: m.current }));
vi.mock("@/lib/stories/storyResearchLimitReached", () => ({
  storyResearchLimitReached: m.limit,
}));
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate: m.queue }));
const { postStoriesRequestHandler } = await import("@/lib/stories/postStoriesRequestHandler");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const URL_ = `https://api.example/api/artist/${ARTIST}/stories/request`;
const post = (body?: object) =>
  postStoriesRequestHandler(
    new Request(URL_, { method: "POST", body: body && JSON.stringify(body) }),
    ARTIST,
  );
const NONE = { track: null, album: null };
const ISRC = "USABC2600001";
const stories = { track: [], album: [], artist: [{ id: "s1", kind: "artist" }] };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.validate.mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.artist.mockResolvedValue({ id: ARTIST });
  m.current.mockResolvedValue({ state: "not_started" });
  m.limit.mockResolvedValue(false);
  m.queue.mockResolvedValue({ jobId: "j1", alreadyRunning: false });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("postStoriesRequestHandler", () => {
  it("returns the validation error without reading or queueing", async () => {
    const unauthorized = NextResponse.json({ status: "error" }, { status: 401 });
    m.validate.mockResolvedValueOnce(unauthorized);
    expect(await post()).toBe(unauthorized);
    expect(m.current).not.toHaveBeenCalled();
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("404s on an unknown artist", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    expect((await post()).status).toBe(404);
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("returns the stories when there are some, without queueing or counting the cap", async () => {
    m.current.mockResolvedValueOnce({ state: "ready", generating: false, stories });
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "ok",
      artistId: ARTIST,
      state: "ready",
      generating: false,
      stories,
    });
    expect(m.limit).not.toHaveBeenCalled();
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("starts the artist's research when there are none: 202 with the job and status URL", async () => {
    const res = await post();
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({
      status: "ok",
      artistId: ARTIST,
      state: "researching",
      jobId: "j1",
      statusUrl: URL_,
    });
    expect(m.current).toHaveBeenCalledWith(ARTIST, NONE);
    expect(m.queue).toHaveBeenCalledWith(ARTIST, NONE, [], false);
    expect(m.verify).not.toHaveBeenCalled();
    expect(console.info).toHaveBeenCalledWith("[stories] request", {
      artistId: ARTIST,
      userId: "u1",
      jobId: "j1",
      alreadyRunning: false,
    });
  });

  it("rejoins the live job on a repeat call, even at the cap", async () => {
    m.current.mockResolvedValueOnce({ state: "researching", jobId: "j0" });
    m.limit.mockResolvedValue(true);
    const res = await post();
    expect(res.status).toBe(202);
    expect(await res.json()).toMatchObject({ state: "researching", jobId: "j0", statusUrl: URL_ });
    expect(m.queue).not.toHaveBeenCalled();
  });

  it.each(["none", "failed"])("reports %s and buys no new run", async state => {
    m.current.mockResolvedValueOnce({ state, jobId: "j0" });
    const res = await post();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", artistId: ARTIST, state, jobId: "j0" });
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("429s at the daily cap instead of starting research", async () => {
    m.limit.mockResolvedValueOnce(true);
    const res = await post();
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      status: "error",
      error: "Story research has reached today's limit",
    });
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("500s when the queue throws", async () => {
    m.queue.mockRejectedValueOnce(new Error("db down"));
    expect((await post()).status).toBe(500);
  });

  describe("with an album or a song", () => {
    it("400s on a body that doesn't fit, without reading or queueing", async () => {
      for (const body of [{ album: 7 }, { extra: "x" }, { about: "song" }])
        expect((await post(body)).status).toBe(400);
      expect(m.current).not.toHaveBeenCalled();
    });

    it("400s on a track with neither its Spotify ID nor its ISRC: no title is taken on trust", async () => {
      const res = await post({ track: "Song" });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(
        "track needs its song (a Spotify track ID) or its isrc",
      );
      expect(m.verify).not.toHaveBeenCalled();
      expect(m.queue).not.toHaveBeenCalled();
    });

    it("400s on a song that is not confirmed as this artist's, without reading or queueing", async () => {
      m.verify.mockResolvedValueOnce(null);
      const res = await post({ track: "Song", isrc: ISRC });
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("song must be a track by this artist with this title");
      expect(m.current).not.toHaveBeenCalled();
      expect(m.queue).not.toHaveBeenCalled();
    });

    it("researches an album with none, and points the status URL at it", async () => {
      const lists = { stories };
      m.current.mockResolvedValueOnce({ state: "not_started", ...lists });
      const res = await post({ album: " The Record " });
      const album = { track: null, album: "The Record" };
      expect(res.status).toBe(202);
      expect(await res.json()).toEqual({
        status: "ok",
        artistId: ARTIST,
        state: "researching",
        jobId: "j1",
        statusUrl: `${URL_}?album=The+Record`,
        ...lists,
      });
      expect(m.current).toHaveBeenCalledWith(ARTIST, album);
      expect(m.queue).toHaveBeenCalledWith(ARTIST, album, [], false);
    });

    it("researches a song under its confirmed title alone; the album is only read beside it", async () => {
      m.verify.mockResolvedValueOnce("Song");
      const res = await post({ track: "song (feat. Guest)", album: "The Record", isrc: ISRC });
      expect(m.verify).toHaveBeenCalledWith(ARTIST, "song (feat. Guest)", null, ISRC);
      expect(m.current).toHaveBeenCalledWith(ARTIST, { track: "Song", album: "The Record" });
      expect(m.queue).toHaveBeenCalledWith(ARTIST, { track: "Song", album: null }, [], true);
      expect((await res.json()).statusUrl).toBe(`${URL_}?track=Song&album=The+Record`);
    });

    it("takes a Spotify track ID as the song", async () => {
      m.verify.mockResolvedValueOnce("Song");
      const song = "4uLU6hMCjMI75M1A2tKUQC";
      expect((await post({ track: "Song", song, about: "song" })).status).toBe(202);
      expect(m.verify).toHaveBeenCalledWith(ARTIST, "Song", song, null);
    });

    it.each(["ready", "none", "failed"])(
      "reports %s for the target and buys no run",
      async state => {
        m.current.mockResolvedValueOnce({ state, stories });
        const res = await post({ album: "The Record" });
        expect(res.status).toBe(200);
        expect(await res.json()).toMatchObject({ state, stories });
        expect(m.queue).not.toHaveBeenCalled();
      },
    );

    it("429s at the daily cap", async () => {
      m.limit.mockResolvedValueOnce(true);
      expect((await post({ album: "The Record" })).status).toBe(429);
      expect(m.queue).not.toHaveBeenCalled();
    });
  });
});
