import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { getArtistStoriesHandler } from "../getArtistStoriesHandler";

const m = vi.hoisted(() => ({ execute: vi.fn(), artist: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: { execute: m.execute } }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: m.artist }));
const id = "11991454-f9e1-4299-aa33-7dd85c8de5d3";
const url = "http://localhost/api/artist/" + id + "/stories?";
const read = (params: string) => getArtistStoriesHandler(new Request(url + params), id);
const q = "track=Born+Again&album=Highway+To+Hell";
const row = (kind: string, level: string, n: number) => ({
  id: String(n),
  kind,
  headline: "Headline " + n,
  text: "Fact " + n,
  source_url: "https://example.org/article",
  source_title: "Interview",
  image_url: null,
  cta_label: null,
  cta_url: null,
  created_at: "2026-12-08T15:04:05Z",
  track_key: level === "track" ? "born again" : null,
  album_key: level === "artist" ? null : "highway to hell",
});
beforeEach(() => {
  m.execute.mockReset();
  m.artist.mockReset().mockResolvedValue({ id });
});
it("keeps general context in artist by default", async () => {
  m.execute.mockResolvedValueOnce([]).mockResolvedValueOnce([row("artist", "track", 1)]);
  const res = await read(q);
  expect(await res.json()).toMatchObject({
    generating: false,
    stories: { track: [], album: [], artist: [{ kind: "artist" }] },
  });
  expect(m.execute).toHaveBeenCalledTimes(2);
});
it("returns all three lists in one content read and keeps the polling signal", async () => {
  m.execute
    .mockResolvedValueOnce([{ id }])
    .mockResolvedValueOnce([
      row("discovery", "track", 1),
      row("artist", "track", 2),
      row("track", "track", 3),
      row("album", "album", 4),
      row("artist", "artist", 5),
      row("support", "artist", 6),
    ]);
  const res = await read(q);
  expect(res.status).toBe(200);
  expect(res.headers.get("Cache-Control")).toBe("no-store");
  expect(await res.json()).toMatchObject({
    artistId: id,
    generating: true,
    stories: {
      track: [{ id: "3" }],
      album: [{ id: "4" }],
      artist: [{ id: "2" }, { id: "5" }, { kind: "discovery", id: "1" }],
    },
  });
  expect(m.execute).toHaveBeenCalledTimes(2);
  const { text, params } = renderSql(m.execute.mock.calls[1][0] as SQL);
  expect(text).toMatch(/album_key is null or album_key =/i);
  // The artist level reads the artist's own rows and any story linked to them.
  expect(text).toMatch(/exists \(select 1 from story_artists also/);
  expect(params.filter(param => param !== id)).toEqual([
    // The track's key twice (as given, and undecorated), then the title as a listener says it.
    "born again",
    "born again",
    "born again",
    "highway to hell",
    "highway to hell",
  ]);
});
it("still returns an album if the track job saved only artist context", async () => {
  m.execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([row("artist", "track", 1), row("album", "album", 2)]);
  const res = await read(q);
  expect(await res.json()).toMatchObject({
    stories: { track: [], album: [{ id: "2" }], artist: [{ id: "1" }] },
  });
});
it.each(["", "track=Song", "album=Album"])("includes empty arrays for %s", async params => {
  m.execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  const res = await read(params);
  expect(await res.json()).toEqual({
    status: "ok",
    artistId: id,
    generating: false,
    stories: { track: [], album: [], artist: [] },
  });
});
it.each(["track=%00", "album=" + "x".repeat(201)])("rejects %s before reads", async s => {
  expect((await read(s)).status).toBe(400);
  expect(m.artist).not.toHaveBeenCalled();
  expect(m.execute).not.toHaveBeenCalled();
});
