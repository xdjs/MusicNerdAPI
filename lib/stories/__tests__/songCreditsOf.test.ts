import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ execute: vi.fn(), json: vi.fn(), headers: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
vi.mock("@/lib/spotify/readSpotifyJson", () => ({ readSpotifyJson: m.json }));
vi.mock("@/lib/spotify/getSpotifyHeaders", () => ({ getSpotifyHeaders: m.headers }));
const { songCreditsOf } = await import("@/lib/stories/songCreditsOf");

const SONG = "4iV5W9uYEdYUVa79Axb7Rh";
const sp = (n: number) => String(n).repeat(22);
const mn = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.headers.mockResolvedValue({ headers: {} });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
});

it("returns the Music Nerd artists Spotify credits on the song, in credit order", async () => {
  m.json.mockResolvedValue({ artists: [{ id: sp(1) }, { id: sp(2) }, { id: sp(3) }] });
  // The database answers in its own order, and has no artist for the second credit.
  m.execute.mockResolvedValue([
    { id: mn(3), spotify: sp(3) },
    { id: mn(1), spotify: sp(1) },
  ]);
  expect(await songCreditsOf(SONG)).toEqual([mn(1), mn(3)]);
  expect(m.json.mock.calls[0][0]).toBe(`https://api.spotify.com/v1/tracks/${SONG}`);
});

it("asks Spotify about at most six artists", async () => {
  m.json.mockResolvedValue({ artists: [1, 2, 3, 4, 5, 6, 7, 8].map(n => ({ id: sp(n) })) });
  m.execute.mockResolvedValue([]);
  await songCreditsOf(SONG);
  const query = m.execute.mock.calls[0][0] as { queryChunks: unknown[] };
  expect(JSON.stringify(query.queryChunks)).not.toContain(sp(7));
});

it("returns nobody for a bad ID, an unreadable song or a failure, and never throws", async () => {
  expect(await songCreditsOf("../artists/x")).toEqual([]);
  expect(m.json).not.toHaveBeenCalled();
  m.json.mockResolvedValue({ artists: [] });
  expect(await songCreditsOf(SONG)).toEqual([]);
  m.json.mockRejectedValue(new Error("Spotify returned 429"));
  expect(await songCreditsOf(SONG)).toEqual([]);
  expect(m.execute).not.toHaveBeenCalled();
});
