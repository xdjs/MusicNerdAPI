import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  validate: vi.fn(),
  artist: vi.fn(),
  queue: vi.fn(),
  credits: vi.fn(),
  limit: vi.fn(),
  researched: vi.fn(),
  real: vi.fn(),
  recording: vi.fn(),
  recordingCredits: vi.fn(),
}));
vi.mock("@/lib/stories/recordingIsArtists", () => ({ recordingIsArtists: m.recording }));
vi.mock("@/lib/stories/recordingCreditsOf", () => ({ recordingCreditsOf: m.recordingCredits }));
vi.mock("@/lib/stories/songIsArtists", () => ({ songIsArtists: m.real }));
vi.mock("@/lib/stories/songAlreadyResearched", () => ({ songAlreadyResearched: m.researched }));
vi.mock("@/lib/stories/storyResearchLimitReached", () => ({
  storyResearchLimitReached: m.limit,
}));
vi.mock("@/lib/stories/songCreditsOf", () => ({ songCreditsOf: m.credits }));
vi.mock("@/lib/auth/validateSignedInArtistRequest", () => ({
  validateSignedInArtistRequest: m.validate,
}));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
vi.mock("@/lib/stories/queueStoriesGenerate", () => ({ queueStoriesGenerate: m.queue }));
const { postArtistStoriesHandler } = await import("@/lib/stories/postArtistStoriesHandler");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const req = (body?: string) => new Request("https://api/x", { method: "POST", body });
const NONE = { track: null, album: null };

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.validate.mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.artist.mockResolvedValue({ id: ARTIST });
  m.queue.mockResolvedValue({ jobId: "j1", alreadyRunning: false });
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
});

describe("postArtistStoriesHandler", () => {
  it("returns the validation error without queueing", async () => {
    const unauthorized = NextResponse.json(
      { status: "error", error: "Not signed in" },
      { status: 401 },
    );
    m.validate.mockResolvedValueOnce(unauthorized);
    expect(await postArtistStoriesHandler(req(), ARTIST)).toBe(unauthorized);
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("queues a job and returns 202 with CORS", async () => {
    const res = await postArtistStoriesHandler(req(), ARTIST);
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ status: "ok", jobId: "j1", alreadyRunning: false });
    expect(m.queue).toHaveBeenCalledWith(ARTIST, NONE, [], false);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("logs who asked for stories", async () => {
    await postArtistStoriesHandler(req(), ARTIST);
    expect(console.info).toHaveBeenCalledWith("[stories] generate", {
      artistId: ARTIST,
      userId: "u1",
      jobId: "j1",
      alreadyRunning: false,
    });
  });

  it("returns the running job with 202", async () => {
    m.queue.mockResolvedValueOnce({ jobId: "j0", alreadyRunning: true });
    const res = await postArtistStoriesHandler(req(), ARTIST);
    expect(res.status).toBe(202);
    expect((await res.json()).alreadyRunning).toBe(true);
  });

  it("404s on an unknown artist (any signed-in user can ask)", async () => {
    m.artist.mockResolvedValueOnce(undefined);
    expect((await postArtistStoriesHandler(req(), ARTIST)).status).toBe(404);
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("500s when the job can't be queued", async () => {
    m.queue.mockRejectedValueOnce(new Error("db"));
    const res = await postArtistStoriesHandler(req(), ARTIST);
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ status: "error", error: "Couldn't start that" });
  });

  it("queues stories about the track and album in the body", async () => {
    await postArtistStoriesHandler(
      req(JSON.stringify({ track: "Bilongo", album: "Puerta del Sur" })),
      ARTIST,
    );
    expect(m.queue).toHaveBeenCalledWith(
      ARTIST,
      { track: "Bilongo", album: "Puerta del Sur" },
      [],
      false,
    );
  });

  it("400s on a body that isn't JSON or has a bad field, without queueing", async () => {
    expect((await postArtistStoriesHandler(req("{"), ARTIST)).status).toBe(400);
    expect((await postArtistStoriesHandler(req('{"track":5}'), ARTIST)).status).toBe(400);
    expect(m.queue).not.toHaveBeenCalled();
  });

  it("adds the song's other artists from Spotify's credit, only when this artist is on the song", async () => {
    const song = "4iV5W9uYEdYUVa79Axb7Rh";
    const other = "10000000-0000-4000-8000-000000000002";
    m.credits.mockResolvedValue([other, ARTIST]);
    await postArtistStoriesHandler(req(JSON.stringify({ song })), ARTIST);
    expect(m.credits).toHaveBeenCalledWith(song);
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [other, ARTIST], false);
    // Someone else's song adds nobody, and neither does a song that can't be read.
    m.credits.mockResolvedValue([other]);
    await postArtistStoriesHandler(req(JSON.stringify({ song })), ARTIST);
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [], false);
    m.credits.mockResolvedValue([]);
    const res = await postArtistStoriesHandler(req(JSON.stringify({ song })), ARTIST);
    expect(res.status).toBe(202);
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [], false);
  });

  it("answers 429 and queues nothing once the day's research allowance is used", async () => {
    m.limit.mockResolvedValue(true);
    const res = await postArtistStoriesHandler(req(), ARTIST);
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      status: "error",
      error: "Story research has reached today's limit",
    });
    expect(m.queue).not.toHaveBeenCalled();
    expect(m.credits).not.toHaveBeenCalled();
  });

  it("researches a song once, and only a real song by this artist with the title given", async () => {
    const song = "4iV5W9uYEdYUVa79Axb7Rh";
    // The caller's spelling is checked, then dropped: Spotify's title is what is researched.
    const body = JSON.stringify({
      track: "remind me to forget (feat. anything a caller likes)",
      album: "An album a caller made up",
      about: "song",
      song,
    });
    m.real.mockResolvedValue("Remind Me to Forget");
    m.researched.mockResolvedValue(false);
    expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(202);
    expect(m.real).toHaveBeenCalledWith(
      song,
      ARTIST,
      "remind me to forget (feat. anything a caller likes)",
    );
    expect(m.researched).toHaveBeenCalledWith(ARTIST, "Remind Me to Forget");
    expect(m.credits).not.toHaveBeenCalled();
    expect(m.queue).toHaveBeenLastCalledWith(
      ARTIST,
      { track: "Remind Me to Forget", album: null },
      [],
      true,
    );
    m.queue.mockClear();
    // Already researched: 409. A made-up title or someone else's song: 400. Neither queues.
    m.researched.mockResolvedValue(true);
    expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(409);
    m.real.mockResolvedValue(null);
    expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(400);
    // Without the Spotify track there is nothing to check the title against.
    const bare = req('{"track":"Remind Me to Forget","about":"song"}');
    expect((await postArtistStoriesHandler(bare, ARTIST)).status).toBe(400);
    expect(m.queue).not.toHaveBeenCalled();
    // A plain track request is the three-story packet, as before, and is never refused.
    const plain = req('{"track":"Remind Me to Forget"}');
    expect((await postArtistStoriesHandler(plain, ARTIST)).status).toBe(202);
  });

  it("checks a song by its recording code first, so no Spotify track is needed", async () => {
    m.researched.mockResolvedValue(false);
    m.recording.mockResolvedValue("Rush");
    const isrc = "NL8RL2622115";
    const body = JSON.stringify({ track: "rush", about: "song", isrc });
    expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(202);
    expect(m.recording).toHaveBeenCalledWith(isrc, ARTIST, "rush");
    expect(m.real).not.toHaveBeenCalled();
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, { track: "Rush", album: null }, [], true);
    // The code finds nobody: Spotify's word is the second opinion, when a track was sent.
    m.recording.mockResolvedValue(null);
    expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(400);
    m.real.mockResolvedValue("Rush");
    const both = JSON.stringify({
      track: "rush",
      about: "song",
      isrc,
      song: "4iV5W9uYEdYUVa79Axb7Rh",
    });
    expect((await postArtistStoriesHandler(req(both), ARTIST)).status).toBe(202);
    expect(m.real).toHaveBeenCalledWith("4iV5W9uYEdYUVa79Axb7Rh", ARTIST, "rush");
  });

  it("reads an artist job's other artists from the recording code first", async () => {
    const other = "10000000-0000-4000-8000-000000000002";
    m.recordingCredits.mockResolvedValue([ARTIST, other]);
    const body = JSON.stringify({ isrc: "NL8RL2622115", song: "4iV5W9uYEdYUVa79Axb7Rh" });
    expect((await postArtistStoriesHandler(req(body), ARTIST)).status).toBe(202);
    expect(m.credits).not.toHaveBeenCalled();
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [ARTIST, other], false);
  });
});
