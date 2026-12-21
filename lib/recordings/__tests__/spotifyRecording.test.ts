import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ json: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/spotify/readSpotifyJson", () => ({ readSpotifyJson: m.json }));
vi.mock("@/lib/spotify/getSpotifyHeaders", () => ({ getSpotifyHeaders: m.headers }));
const { spotifyRecording } = await import("@/lib/recordings/spotifyRecording");

const sp = (n: number) => String(n).repeat(22);
const ISRC = "NL8RL2622115";
const edition = (first: number, isrc = ISRC, name = "rush") => ({
  name,
  external_ids: { isrc },
  artists: [{ id: sp(first) }, { id: sp(9) }],
});

beforeEach(() => {
  m.json.mockReset();
  m.headers.mockReset().mockResolvedValue({ headers: {} });
});

it("reads the recording's artists from the editions that carry its code", async () => {
  m.json.mockResolvedValue({
    tracks: { items: [edition(2, "USXXX0000001"), edition(1), edition(1)] },
  });
  expect(await spotifyRecording(ISRC)).toEqual({ title: "rush", artistIds: [sp(1), sp(9)] });
  expect(m.json.mock.calls[0][0]).toContain("q=isrc%3ANL8RL2622115");
});

it("is nobody's when Spotify has no edition, or the editions disagree on the first artist", async () => {
  m.json.mockResolvedValue({ tracks: { items: [] } });
  expect(await spotifyRecording(ISRC)).toBeNull();
  m.json.mockResolvedValue({ tracks: { items: [edition(1), edition(2)] } });
  expect(await spotifyRecording(ISRC)).toBeNull();
});

it("throws when Spotify can't be read", async () => {
  m.json.mockRejectedValue(new Error("Spotify returned 429"));
  await expect(spotifyRecording(ISRC)).rejects.toThrow("429");
});
