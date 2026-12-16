import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ copy: vi.fn(), spotify: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/spotify/getSpotifyHeaders", () => ({ getSpotifyHeaders: m.headers }));
vi.mock("@/lib/stories/generate/copyStoryImage", () => ({ copyStoryImage: m.copy }));
vi.mock("@/lib/musicPlatform/getSpotifyArtistImage", () => ({ getSpotifyArtistImage: m.spotify }));
const { storyPhotoOf } = await import("@/lib/stories/generate/storyPhotoOf");

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.copy.mockImplementation(async (url: string) => `stored:${url}`);
  m.spotify.mockResolvedValue("https://i.scdn.co/image/x");
  m.headers.mockResolvedValue({ headers: { Authorization: "Bearer t" } });
});

describe("storyPhotoOf", () => {
  it("prefers the artist's uploaded photo", async () => {
    expect(await storyPhotoOf({ customImage: "https://own.jpg", spotify: "s1" }, "a1")).toBe(
      "stored:https://own.jpg",
    );
    expect(m.spotify).not.toHaveBeenCalled();
  });

  it("uses the Spotify photo when there's no upload or it can't be copied", async () => {
    expect(await storyPhotoOf({ customImage: null, spotify: "s1" }, "a1")).toBe(
      "stored:https://i.scdn.co/image/x",
    );
    expect(m.spotify).toHaveBeenCalledWith("s1", { headers: { Authorization: "Bearer t" } });
    m.headers.mockRejectedValue(new Error("no credentials"));
    expect(await storyPhotoOf({ customImage: null, spotify: "s1" }, "a1")).toBe(
      "stored:https://i.scdn.co/image/x",
    );
    expect(m.spotify).toHaveBeenLastCalledWith("s1", null);
    m.headers.mockResolvedValue({ headers: { Authorization: "Bearer t" } });
    m.copy.mockImplementation(async (url: string) =>
      url.includes("scdn") ? `stored:${url}` : null,
    );
    expect(await storyPhotoOf({ customImage: "https://1x1.png", spotify: "s1" }, "a1")).toBe(
      "stored:https://i.scdn.co/image/x",
    );
  });

  it("is null with neither", async () => {
    expect(await storyPhotoOf({ customImage: null, spotify: null }, "a1")).toBeNull();
  });
});
