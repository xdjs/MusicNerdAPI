import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { getArtistStoriesHandler } from "../getArtistStoriesHandler";
vi.mock("../read/hasStoryReviews", () => ({ hasStoryReviews: async () => false }));

const m = vi.hoisted(() => ({ execute: vi.fn(), artist: vi.fn() }));
vi.mock("@/lib/db/db", () => ({
  db: {
    execute: m.execute,
    transaction: (run: (tx: unknown) => unknown) => run({ execute: m.execute }),
  },
}));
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
it("keeps the old mixed array and short circuit when grouping is omitted", async () => {
  m.execute.mockResolvedValueOnce([]).mockResolvedValueOnce([row("artist", "track", 1)]);
  const res = await read(q);
  expect(await res.json()).toMatchObject({ generating: false, stories: [{ kind: "artist" }] });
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
  const res = await read(q + "&groupBy=scope");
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
  expect(params).toEqual([id, "born again", "highway to hell", id, "highway to hell", id]);
});
it("still returns an album if the track job saved only artist context", async () => {
  m.execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([row("artist", "track", 1), row("album", "album", 2)]);
  const res = await read(q + "&groupBy=scope");
  expect(await res.json()).toMatchObject({
    stories: { track: [], album: [{ id: "2" }], artist: [{ id: "1" }] },
  });
});
it.each(["", "track=Song&", "album=Album&"])("includes empty arrays for %s", async params => {
  m.execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
  const res = await read(params + "groupBy=scope");
  expect(await res.json()).toEqual({
    status: "ok",
    artistId: id,
    generating: false,
    stories: { track: [], album: [], artist: [] },
  });
});
it.each([
  "groupBy=other",
  "groupBy=scope&groupBy=scope",
  "track=x&track=y&groupBy=scope",
  "groupBy=scope&spotifyTrack=unknown",
  "groupBy=scope&track=%00",
])("rejects %s before reads", async s => {
  expect((await read(s)).status).toBe(400);
  expect(m.artist).not.toHaveBeenCalled();
  expect(m.execute).not.toHaveBeenCalled();
});
