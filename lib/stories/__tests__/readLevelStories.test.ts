import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({
  db: {
    execute,
    transaction: (fn: (tx: { execute: typeof execute }) => unknown) => fn({ execute }),
  },
}));
vi.mock("../read/hasStoryReviews", () => ({ hasStoryReviews: async () => false }));
const { readLevelStories } = await import("@/lib/stories/readLevelStories");

beforeEach(() =>
  execute.mockReset().mockResolvedValue([
    {
      headline: "H",
      text: "T",
      image_url: null,
      source_url: null,
      source_title: null,
      cta_label: null,
      cta_url: null,
      id: "s1",
      kind: "support",
      created_at: "2026-12-10T15:04:05Z",
    },
    {
      headline: "H",
      text: "T",
      image_url: null,
      source_url: null,
      source_title: null,
      cta_label: null,
      cta_url: null,
      id: "s2",
      kind: "track",
      created_at: "2026-12-10T15:04:05Z",
    },
  ]),
);

describe("readLevelStories", () => {
  it("reads one level's stories, newest first, stories added together ordered by kind", async () => {
    const rows = await readLevelStories("a1", { track: "Bilongo", album: null });
    expect(rows.map(r => r.card.id)).toEqual(["s2", "s1"]);
    const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
    expect(text).toMatch(/from stories where artist_id = \$1::uuid and track_key = \$2/);
    expect(text).toMatch(/order by created_at desc$/);
    expect(text).not.toMatch(/position/);
    expect(params).toEqual(["a1", "bilongo"]);
  });
});
