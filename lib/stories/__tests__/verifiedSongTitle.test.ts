import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ recording: vi.fn(), song: vi.fn() }));
vi.mock("@/lib/stories/recordingIsArtists", () => ({ recordingIsArtists: m.recording }));
vi.mock("@/lib/stories/songIsArtists", () => ({ songIsArtists: m.song }));
const { verifiedSongTitle } = await import("@/lib/stories/verifiedSongTitle");

beforeEach(() => Object.values(m).forEach(f => f.mockReset().mockResolvedValue(null)));

it("asks the recording's code first and stops when it confirms", async () => {
  m.recording.mockResolvedValue("Song");
  expect(await verifiedSongTitle("a1", "song", "spotify-id", "USABC2600001")).toBe("Song");
  expect(m.recording).toHaveBeenCalledWith("USABC2600001", "a1", "song");
  expect(m.song).not.toHaveBeenCalled();
});

it("falls back to the Spotify track", async () => {
  m.song.mockResolvedValue("Song");
  expect(await verifiedSongTitle("a1", "song", "spotify-id", "USABC2600001")).toBe("Song");
  expect(m.song).toHaveBeenCalledWith("spotify-id", "a1", "song");
});

it("is null when neither confirms, or neither was sent", async () => {
  expect(await verifiedSongTitle("a1", "song", "spotify-id", "USABC2600001")).toBeNull();
  expect(await verifiedSongTitle("a1", "song", null, null)).toBeNull();
  expect(m.recording).toHaveBeenCalledTimes(1);
  expect(m.song).toHaveBeenCalledTimes(1);
});
