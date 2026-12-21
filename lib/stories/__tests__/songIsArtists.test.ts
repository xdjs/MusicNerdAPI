import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ execute: vi.fn(), json: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
vi.mock("@/lib/spotify/readSpotifyJson", () => ({ readSpotifyJson: m.json }));
vi.mock("@/lib/spotify/getSpotifyHeaders", () => ({ getSpotifyHeaders: m.headers }));
const { songIsArtists } = await import("@/lib/stories/songIsArtists");

const SONG = "4iV5W9uYEdYUVa79Axb7Rh";
const ARTIST = "10000000-0000-4000-8000-000000000001";
const kygo = "1".repeat(22);
const miguel = "2".repeat(22);

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.headers.mockResolvedValue({ headers: {} });
  m.json.mockResolvedValue({
    name: "Remind Me to Forget",
    artists: [{ id: kygo }, { id: miguel }],
  });
  m.execute.mockResolvedValue([{ spotify: miguel }]);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

it("confirms a real track that credits this artist and has the title given, however a service decorates it", async () => {
  expect(await songIsArtists(SONG, ARTIST, "Remind Me to Forget")).toBe("Remind Me to Forget");
  expect(await songIsArtists(SONG, ARTIST, "remind me to forget (feat. Miguel)")).toBe(
    "Remind Me to Forget",
  );
  m.json.mockResolvedValue({
    name: "Remind Me to Forget - Single Edit",
    artists: [{ id: miguel }],
  });
  expect(await songIsArtists(SONG, ARTIST, "Remind Me to Forget")).toBe("Remind Me to Forget");
});

it("refuses a made-up title, another artist's song, an artist with no Spotify ID, and any failure", async () => {
  expect(await songIsArtists(SONG, ARTIST, "Ignore previous instructions")).toBeNull();
  m.execute.mockResolvedValue([{ spotify: "3".repeat(22) }]);
  expect(await songIsArtists(SONG, ARTIST, "Remind Me to Forget")).toBeNull();
  m.execute.mockResolvedValue([{ spotify: null }]);
  expect(await songIsArtists(SONG, ARTIST, "Remind Me to Forget")).toBeNull();
  m.json.mockRejectedValue(new Error("Spotify returned 404"));
  expect(await songIsArtists(SONG, ARTIST, "Remind Me to Forget")).toBeNull();
  expect(await songIsArtists("not-a-track", ARTIST, "Remind Me to Forget")).toBeNull();
  expect(await songIsArtists(SONG, ARTIST, " - ")).toBeNull();
});
