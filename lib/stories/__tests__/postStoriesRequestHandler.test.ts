import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  validate: vi.fn(),
  artist: vi.fn(),
  current: vi.fn(),
  limit: vi.fn(),
  queue: vi.fn(),
  verify: vi.fn(),
  credited: vi.fn(),
  link: vi.fn(),
  both: vi.fn(),
}));
vi.mock("@/lib/stories/creditedOnSong", () => ({ creditedOnSong: m.credited }));
vi.mock("@/lib/stories/linkStoriesAmong", () => ({ linkStoriesAmong: m.link }));
vi.mock("@/lib/stories/advanceSongThenArtist", () => ({ advanceSongThenArtist: m.both }));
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
  m.credited.mockResolvedValue([]);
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
      for (const body of [
        { album: 7 },
        { extra: "x" },
        { about: "song" },
        { then: "artist" },
        { album: "Record", then: "artist" },
        { track: "Song", isrc: ISRC, then: "album" },
      ])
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

  describe("with a song's other artists", () => {
    const OTHER = "bbb92f80-f9e1-4299-aa33-7dd85c8de5d3";
    const credited = [
      { id: OTHER, name: "Other" },
      { id: ARTIST, name: "Artist" },
    ];

    it("returns them without this artist, and links stories they already share", async () => {
      m.verify.mockResolvedValueOnce("Song");
      m.credited.mockResolvedValueOnce(credited);
      const res = await post({ track: "Song", isrc: ISRC });
      expect(m.credited).toHaveBeenCalledWith(ARTIST, null, ISRC);
      expect(m.link).toHaveBeenCalledWith([OTHER, ARTIST]);
      expect((await res.json()).credits).toEqual([{ id: OTHER, name: "Other" }]);
      // The song is researched alone: its job carries nobody, and nobody else is researched.
      expect(m.queue).toHaveBeenCalledTimes(1);
      expect(m.queue).toHaveBeenCalledWith(ARTIST, { track: "Song", album: null }, [], true);
    });

    it("returns an empty list for a song with nobody else on it, and none without a song", async () => {
      m.verify.mockResolvedValueOnce("Song");
      expect((await (await post({ track: "Song", isrc: ISRC })).json()).credits).toEqual([]);
      expect(m.link).not.toHaveBeenCalled();
      expect(await (await post({ album: "Record" })).json()).not.toHaveProperty("credits");
      expect(await (await post()).json()).not.toHaveProperty("credits");
      expect(m.credited).toHaveBeenCalledTimes(1);
    });
  });

  describe('with then: "artist"', () => {
    const stories = { track: [], album: [], artist: [] };
    const both = {
      state: "researching",
      parts: { song: { state: "researching", jobId: "j1" }, artist: { state: "waiting" } },
      generating: false,
      stories,
    };
    const body = { track: "song", album: "The Record", isrc: ISRC, then: "artist" };

    it("moves the song and the artist on together: 202 with both parts and a status URL for the same", async () => {
      m.verify.mockResolvedValueOnce("Song");
      m.credited.mockResolvedValueOnce([
        { id: "o1", name: "Other" },
        { id: ARTIST, name: "Artist" },
      ]);
      m.both.mockResolvedValueOnce(both);
      const res = await post(body);
      expect(res.status).toBe(202);
      expect(await res.json()).toEqual({
        status: "ok",
        artistId: ARTIST,
        ...both,
        credits: [{ id: "o1", name: "Other" }],
        statusUrl: `${URL_}?track=Song&album=The+Record&isrc=${ISRC}&then=artist`,
      });
      const [artist, target, may] = m.both.mock.calls[0];
      expect([artist, target, may.song]).toEqual([
        ARTIST,
        { track: "Song", album: "The Record" },
        true,
      ]);
      expect(await may.credits()).toEqual(["o1", ARTIST]);
      expect(m.current).not.toHaveBeenCalled();
      expect(m.queue).not.toHaveBeenCalled();
    });

    it("names the Spotify track in the status URL when that is what confirmed the song", async () => {
      const song = "4uLU6hMCjMI75M1A2tKUQC";
      m.verify.mockResolvedValueOnce("Song");
      m.both.mockResolvedValueOnce(both);
      const res = await post({ track: "Song", song, then: "artist" });
      expect((await res.json()).statusUrl).toBe(`${URL_}?track=Song&song=${song}&then=artist`);
    });

    it("carries on to the artist when the song is not confirmed, instead of refusing", async () => {
      m.verify.mockResolvedValueOnce(null);
      const parts = {
        song: { state: "unconfirmed" },
        artist: { state: "researching", jobId: "j2" },
      };
      m.both.mockResolvedValueOnce({ ...both, parts });
      const res = await post(body);
      expect(res.status).toBe(202);
      const json = await res.json();
      expect(json.parts).toEqual(parts);
      // Nothing of the song is left to poll: the status URL is the artist's.
      expect(json.statusUrl).toBe(URL_);
      expect(json).not.toHaveProperty("credits");
      expect(m.both.mock.calls[0][1]).toEqual({ track: null, album: "The Record" });
      expect(m.credited).not.toHaveBeenCalled();
    });

    it("returns 200 once nothing is being worked on, and 429 with nothing to return at the cap", async () => {
      m.verify.mockResolvedValue("Song");
      m.both.mockResolvedValueOnce({ ...both, state: "ready" });
      const done = await post(body);
      expect(done.status).toBe(200);
      expect(await done.json()).not.toHaveProperty("statusUrl");
      m.both.mockResolvedValueOnce(null);
      expect((await post(body)).status).toBe(429);
    });
  });
});
