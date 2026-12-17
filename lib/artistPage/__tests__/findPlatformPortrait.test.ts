import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ headers: vi.fn(), spotify: vi.fn(), deezer: vi.fn() }));
vi.mock("@/lib/spotify/getSpotifyHeaders", () => ({ getSpotifyHeaders: m.headers }));
vi.mock("@/lib/musicPlatform/getSpotifyArtistImage", () => ({ getSpotifyArtistImage: m.spotify }));
vi.mock("@/lib/musicPlatform/fetchDeezerArtist", () => ({ fetchDeezerArtist: m.deezer }));
const { findPlatformPortrait } = await import("@/lib/artistPage/findPlatformPortrait");
beforeEach(() => {
  vi.clearAllMocks();
  m.headers.mockResolvedValue({ headers: {} });
  m.deezer.mockResolvedValue({ picture_xl: "https://cdn/xl.jpg" });
});

it("prefers Spotify, even while its Web API is resting", async () => {
  m.headers.mockRejectedValue(new Error("cooldown"));
  m.spotify.mockResolvedValue("https://i.scdn.co/image/a");
  expect(await findPlatformPortrait("s", "1")).toBe("https://i.scdn.co/image/a");
  expect(m.spotify).toHaveBeenCalledWith("s", null);
  expect(m.deezer).not.toHaveBeenCalled();
});

it("falls back to Deezer's large picture, then null", async () => {
  m.spotify.mockRejectedValue(new Error("down"));
  expect(await findPlatformPortrait("s", "1")).toBe("https://cdn/xl.jpg");
  expect(await findPlatformPortrait("s", null)).toBeNull();
});
