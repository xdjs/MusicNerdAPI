import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { readQuerySchema } from "../read/schemas";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({
  db: {
    execute,
    transaction: (fn: (tx: { execute: typeof execute }) => unknown) => fn({ execute }),
  },
}));
vi.mock("../read/hasStoryReviews", () => ({ hasStoryReviews: async () => false }));
const NONE = { track: null, album: null };
const { readArtistStories } = await import("@/lib/stories/readArtistStories");

const row = (n: number, created_at = "2026-12-08T15:04:05Z", kind = "artist") => ({
  id: `s${n}`,
  kind,
  headline: "H",
  text: "T",
  source_url: "https://example.com",
  source_title: "Example",
  image_url: null,
  cta_label: null,
  cta_url: null,
  created_at,
});

beforeEach(() => execute.mockReset());

describe("readArtistStories", () => {
  it("returns every story newest first, in display order", async () => {
    execute
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        row(6, "2026-12-10T15:04:05Z", "support"),
        row(5, "2026-12-10T15:04:05Z"),
        row(0),
      ]);
    const view = await readArtistStories("a1", NONE);
    expect(view.stories.map(s => s.id)).toEqual(["s5", "s6", "s0"]);
    expect(view.stories[0]).not.toHaveProperty("order");
    expect(view).not.toHaveProperty("generatedAt");
    expect(view.generating).toBe(false);
    expect(renderSql(execute.mock.calls[1][0] as SQL).text).toMatch(/order by created_at desc$/);
  });

  it("returns an empty list when there are no stories", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await readArtistStories("a1", NONE)).toEqual({
      generating: false,
      stories: [],
    });
  });

  it("reports generating while a stories job is live", async () => {
    execute.mockResolvedValueOnce([{ id: "j1" }]).mockResolvedValueOnce([row(0)]);
    expect((await readArtistStories("a1", NONE)).generating).toBe(true);
  });

  it("returns the track's stories when the track has some", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([row(0)]);
    const view = await readArtistStories("a1", { track: "Bilongo", album: "Puerta del Sur" });
    expect(view).not.toHaveProperty("level");
    expect(renderSql(execute.mock.calls[1][0] as SQL).text).toMatch(
      /from stories where .* and track_key = /,
    );
  });

  it("falls back to the album, then the artist, when the track or album has no stories", async () => {
    execute
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(0)]);
    const view = await readArtistStories("a1", { track: "Obscure B-side", album: "Rare LP" });
    expect(view.stories).toHaveLength(1);
    const tables = execute.mock.calls.slice(1).map(([q]) => renderSql(q as SQL).text);
    expect(tables[0]).toMatch(/from stories where .* and track_key = /);
    expect(tables[1]).toMatch(/from stories where .* and track_key is null and album_key = /);
    expect(tables[2]).toMatch(/from stories where .* and track_key is null and album_key is null /);
  });

  it("skips the album when only a track is given", async () => {
    execute
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row(0)]);
    const view = await readArtistStories("a1", { track: "Bilongo", album: null });
    expect(view.stories).toHaveLength(1);
    expect(renderSql(execute.mock.calls[2][0] as SQL).text).toMatch(/and album_key is null /);
  });
});
it("does not substitute for a story excluded by seen, and allows explicitly turning fallback off", async () => {
  execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([
      { ...row(1, undefined, "track"), id: "11111111-1111-4111-8111-111111111111" },
    ]);
  const target = { track: "Song", album: null };
  const result = await readArtistStories(
    "a1",
    target,
    readQuerySchema.parse({ track: "Song", seen: "11111111-1111-4111-8111-111111111111" }),
  );
  expect(result.stories).toEqual([]);
  expect(execute).toHaveBeenCalledTimes(2);
  execute
    .mockReset()
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([row(2)]);
  expect(
    (
      await readArtistStories(
        "a1",
        target,
        readQuerySchema.parse({ track: "Song", fallback: "none" }),
      )
    ).stories,
  ).toEqual([]);
  expect(execute).toHaveBeenCalledTimes(2);
});
