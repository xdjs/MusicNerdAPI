import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ recording: vi.fn(), song: vi.fn(), artist: vi.fn() }));
vi.mock("@/lib/recordings/recordingArtists", () => ({ recordingArtists: m.recording }));
vi.mock("@/lib/stories/songCreditsOf", () => ({ songCreditsOf: m.song }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
const { creditedOnSong } = await import("@/lib/stories/creditedOnSong");

const both = [
  { id: "a1", name: "Artist" },
  { id: "o1", name: "Other" },
];
beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.song.mockResolvedValue([]);
  m.artist.mockImplementation(async (id: string) => both.find(a => a.id === id));
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

it("reads the credit from the recording's code, as ids and names only", async () => {
  m.recording.mockResolvedValue({
    title: "Song",
    via: "deezer",
    artists: both.map(a => ({ ...a, spotify: "s", deezer: "d" })),
  });
  expect(await creditedOnSong("a1", "spotify-id", "USABC2600001")).toEqual(both);
  expect(m.song).not.toHaveBeenCalled();
});

it("falls back to the Spotify track when the code finds nobody or fails", async () => {
  m.song.mockResolvedValue(["a1", "o1", "gone"]);
  m.recording.mockResolvedValue(null);
  expect(await creditedOnSong("a1", "spotify-id", "USABC2600001")).toEqual(both);
  m.recording.mockRejectedValue(new Error("down"));
  expect(await creditedOnSong("a1", "spotify-id", "USABC2600001")).toEqual(both);
  expect(await creditedOnSong("a1", "spotify-id", null)).toEqual(both);
});

it("credits nobody on a song this artist is not on, or with no song", async () => {
  m.song.mockResolvedValue(["o1"]);
  expect(await creditedOnSong("a1", "spotify-id", null)).toEqual([]);
  expect(await creditedOnSong("a1", null, null)).toEqual([]);
});
