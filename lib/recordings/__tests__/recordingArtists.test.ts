import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ deezer: vi.fn(), spotify: vi.fn(), known: vi.fn() }));
vi.mock("@/lib/recordings/deezerRecording", () => ({ deezerRecording: m.deezer }));
vi.mock("@/lib/recordings/spotifyRecording", () => ({ spotifyRecording: m.spotify }));
vi.mock("@/lib/recordings/artistsByPlatformIds", () => ({ artistsByPlatformIds: m.known }));
const { recordingArtists } = await import("@/lib/recordings/recordingArtists");

const artist = (id: string) => ({ id, name: id, spotify: null, deezer: null });
const ISRC = "NL8RL2622115";

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

it("follows Deezer to the artists Music Nerd knows, and never asks Spotify", async () => {
  m.deezer.mockResolvedValue({ title: "rush", artistIds: ["5", "6", "7"] });
  m.known.mockResolvedValue(
    new Map([
      ["5", artist("a")],
      ["7", artist("c")],
    ]),
  );
  expect(await recordingArtists(ISRC)).toEqual({
    title: "rush",
    artists: [artist("a"), artist("c")],
    via: "deezer",
  });
  expect(m.known).toHaveBeenCalledWith("deezer", ["5", "6", "7"]);
  expect(m.spotify).not.toHaveBeenCalled();
});

it("asks Spotify when Deezer lacks the recording, is down, or its first artist is unknown", async () => {
  m.spotify.mockResolvedValue({ title: "Rush", artistIds: ["s1"] });
  for (const deezer of [
    () => m.deezer.mockResolvedValue(null),
    () => m.deezer.mockRejectedValue(new Error("down")),
    () => m.deezer.mockResolvedValue({ title: "rush", artistIds: ["5", "7"] }),
  ]) {
    deezer();
    // Deezer's first artist (5) is not one Music Nerd knows; Spotify's is.
    m.known.mockImplementation(async (via: string) =>
      via === "spotify" ? new Map([["s1", artist("a")]]) : new Map([["7", artist("c")]]),
    );
    expect(await recordingArtists(ISRC)).toEqual({
      title: "Rush",
      artists: [artist("a")],
      via: "spotify",
    });
  }
});

it("is nobody's when no service leads to an artist, and throws only when every service failed", async () => {
  m.deezer.mockResolvedValue(null);
  m.spotify.mockResolvedValue(null);
  expect(await recordingArtists(ISRC)).toBeNull();
  m.spotify.mockRejectedValue(new Error("429"));
  expect(await recordingArtists(ISRC)).toBeNull();
  m.deezer.mockRejectedValue(new Error("down"));
  await expect(recordingArtists(ISRC)).rejects.toThrow("429");
});
