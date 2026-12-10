import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { readArtistStories } = await import("@/lib/stories/readArtistStories");

const row = (position: number, created_at = "2026-12-08T15:04:05Z") => ({
  id: `s${position}`,
  position,
  kind: "artist",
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
  it("returns every story newest first, numbered in that order, with when the newest set was made", async () => {
    execute
      .mockResolvedValueOnce([
        row(5, "2026-12-10T15:04:05Z"),
        row(6, "2026-12-10T15:04:05Z"),
        row(0),
      ])
      .mockResolvedValueOnce([]);
    const view = await readArtistStories("a1");
    expect(view.stories.map(s => [s.id, s.order])).toEqual([
      ["s5", 0],
      ["s6", 1],
      ["s0", 2],
    ]);
    expect(view.generatedAt).toBe("2026-12-10T15:04:05Z");
    expect(view.regenerating).toBe(false);
    expect(renderSql(execute.mock.calls[0][0] as SQL).text).toMatch(
      /order by created_at desc, position$/,
    );
  });

  it("has no generatedAt and an empty list when there are no stories", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await readArtistStories("a1")).toEqual({
      generatedAt: null,
      regenerating: false,
      stories: [],
    });
  });

  it("reports regenerating while a stories job is live", async () => {
    execute.mockResolvedValueOnce([row(0)]).mockResolvedValueOnce([{ id: "j1" }]);
    expect((await readArtistStories("a1")).regenerating).toBe(true);
  });
});
