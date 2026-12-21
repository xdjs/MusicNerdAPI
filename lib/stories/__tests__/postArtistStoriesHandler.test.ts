import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({
  validate: vi.fn(),
  artist: vi.fn(),
  queue: vi.fn(),
  credits: vi.fn(),
  limit: vi.fn(),
}));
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
    expect(m.queue).toHaveBeenCalledWith(ARTIST, NONE, []);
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
    expect(m.queue).toHaveBeenCalledWith(ARTIST, { track: "Bilongo", album: "Puerta del Sur" }, []);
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
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, [other, ARTIST]);
    // Someone else's song adds nobody, and neither does a song that can't be read.
    m.credits.mockResolvedValue([other]);
    await postArtistStoriesHandler(req(JSON.stringify({ song })), ARTIST);
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, []);
    m.credits.mockResolvedValue([]);
    const res = await postArtistStoriesHandler(req(JSON.stringify({ song })), ARTIST);
    expect(res.status).toBe(202);
    expect(m.queue).toHaveBeenLastCalledWith(ARTIST, NONE, []);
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
});
