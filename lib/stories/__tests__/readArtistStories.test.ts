import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { readArtistStories } = await import("@/lib/stories/readArtistStories");

const row = (id: string, kind = "artist", created_at = "2026-12-08T15:04:05Z") => ({
  id,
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
      .mockResolvedValueOnce([
        row("new-support", "support", "2026-12-10T15:04:05Z"),
        row("new-artist", "artist", "2026-12-10T15:04:05Z"),
        row("old"),
      ])
      .mockResolvedValueOnce([]);
    const view = await readArtistStories("a1");
    expect(view.stories.map(s => s.id)).toEqual(["new-artist", "new-support", "old"]);
    expect(view.stories[0]).not.toHaveProperty("order");
    expect(view).not.toHaveProperty("generatedAt");
    expect(view.generating).toBe(false);
    expect(renderSql(execute.mock.calls[0][0] as SQL).text).toMatch(/order by created_at desc$/);
  });

  it("returns an empty list when there are no stories", async () => {
    execute.mockResolvedValueOnce([]).mockResolvedValueOnce([]);
    expect(await readArtistStories("a1")).toEqual({
      generating: false,
      stories: [],
    });
  });

  it("reports generating while a stories job is live", async () => {
    execute.mockResolvedValueOnce([row("s0")]).mockResolvedValueOnce([{ id: "j1" }]);
    expect((await readArtistStories("a1")).generating).toBe(true);
  });
});
