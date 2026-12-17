import { beforeEach, expect, it, vi } from "vitest";

const { spotify, deezer } = vi.hoisted(() => ({ spotify: vi.fn(), deezer: vi.fn() }));
vi.mock("@/lib/musicPlatform/getSpotifyArtist", () => ({ getSpotifyArtist: spotify }));
vi.mock("@/lib/musicPlatform/getDeezerArtist", () => ({ getDeezerArtist: deezer }));
const { getPlatformArtistHandler } = await import("@/lib/musicPlatform/getPlatformArtistHandler");
const SPOTIFY_ID = "4Z8W4fKeB5YxbusRsdQVPb";
beforeEach(() => vi.clearAllMocks());

it("returns the artist from the platform asked for", async () => {
  deezer.mockResolvedValue({ platform: "deezer", name: "Example" });
  const response = await getPlatformArtistHandler("deezer", "11600");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    status: "ok",
    artist: { platform: "deezer", name: "Example" },
  });
  expect(deezer).toHaveBeenCalledWith("11600");
  expect(spotify).not.toHaveBeenCalled();
});

it("asks no platform about a bad id", async () => {
  expect((await getPlatformArtistHandler("spotify", "nope")).status).toBe(400);
  expect(spotify).not.toHaveBeenCalled();
});

it("is a 404 when the platform has no such artist", async () => {
  spotify.mockResolvedValue(null);
  const response = await getPlatformArtistHandler("spotify", SPOTIFY_ID);
  expect(response.status).toBe(404);
  expect(await response.json()).toMatchObject({ error: "Artist not found on Spotify" });
});

it("is a 503 while the platform is refusing", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  spotify.mockRejectedValue(new Error("429"));
  const response = await getPlatformArtistHandler("spotify", SPOTIFY_ID);
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ error: "Spotify is temporarily unavailable" });
  log.mockRestore();
});
