import { NextResponse } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  validate: vi.fn(),
  link: vi.fn(),
  credits: vi.fn(),
  recording: vi.fn(),
}));
vi.mock("@/lib/stories/recordingCreditsOf", () => ({ recordingCreditsOf: m.recording }));
vi.mock("@/lib/auth/validateSignedInArtistRequest", () => ({
  validateSignedInArtistRequest: m.validate,
}));
vi.mock("@/lib/stories/linkStoriesAmong", () => ({ linkStoriesAmong: m.link }));
vi.mock("@/lib/stories/songCreditsOf", () => ({ songCreditsOf: m.credits }));
const { postStoryCreditsHandler } = await import("@/lib/stories/postStoryCreditsHandler");

const ARTIST = "10000000-0000-4000-8000-000000000001";
const OTHER = "10000000-0000-4000-8000-000000000002";
const SONG = "4iV5W9uYEdYUVa79Axb7Rh";
const post = (body: unknown) =>
  postStoryCreditsHandler(
    new Request("https://api/x", { method: "POST", body: JSON.stringify(body) }),
    ARTIST,
  );

beforeEach(() => {
  m.validate.mockReset().mockResolvedValue({ artistId: ARTIST, userId: "u1" });
  m.link.mockReset().mockResolvedValue(2);
  m.credits.mockReset().mockResolvedValue([ARTIST, OTHER]);
  m.recording.mockReset().mockResolvedValue([]);
});

describe("postStoryCreditsHandler", () => {
  it("links stories among the artists Spotify credits on the song, and says how many", async () => {
    const res = await post({ song: SONG });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", linked: 2 });
    expect(m.credits).toHaveBeenCalledWith(SONG);
    expect(m.link).toHaveBeenCalledWith([ARTIST, OTHER]);
  });

  it("reads the credit from the recording's code first, and from Spotify only when that finds nobody", async () => {
    m.recording.mockResolvedValue([OTHER, ARTIST]);
    expect(await (await post({ isrc: "NL8RL2622115", song: SONG })).json()).toEqual({
      status: "ok",
      linked: 2,
    });
    expect(m.recording).toHaveBeenCalledWith("NL8RL2622115");
    expect(m.credits).not.toHaveBeenCalled();
    expect(m.link).toHaveBeenCalledWith([OTHER, ARTIST]);
    m.recording.mockResolvedValue([]);
    await post({ isrc: "NL8RL2622115", song: SONG });
    expect(m.credits).toHaveBeenCalledWith(SONG);
    // The code alone is enough: no Spotify track, no Spotify question.
    m.credits.mockClear();
    expect((await post({ isrc: "NL8RL2622115" })).status).toBe(200);
    expect(m.credits).not.toHaveBeenCalled();
  });

  it("links nothing for a song this artist is not credited on, or one that can't be read", async () => {
    for (const credited of [[OTHER], []]) {
      m.credits.mockResolvedValue(credited);
      const res = await post({ song: SONG });
      expect(await res.json()).toEqual({ status: "ok", linked: 0 });
    }
    expect(m.link).not.toHaveBeenCalled();
  });

  it("refuses anything but a Spotify track ID: a caller never says who is on a song", async () => {
    for (const body of [
      {},
      { song: "x" },
      { isrc: "x" },
      { with: [OTHER] },
      { song: SONG, with: [OTHER] },
      null,
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(m.credits).not.toHaveBeenCalled();
    expect(m.link).not.toHaveBeenCalled();
  });

  it("passes on a sign-in failure and answers 500 when linking fails", async () => {
    m.validate.mockResolvedValueOnce(NextResponse.json({}, { status: 401 }));
    expect((await post({ song: SONG })).status).toBe(401);
    m.link.mockRejectedValueOnce(new Error("db"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect((await post({ song: SONG })).status).toBe(500);
  });
});
