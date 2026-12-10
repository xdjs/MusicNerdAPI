import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { readLevelStories } = await import("@/lib/stories/readLevelStories");

beforeEach(() => execute.mockReset().mockResolvedValue([{ id: "s1" }]));

describe("readLevelStories", () => {
  it("reads one level's stories, newest first", async () => {
    expect(await readLevelStories("a1", { track: "Bilongo", album: null })).toEqual([{ id: "s1" }]);
    const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
    expect(text).toMatch(/from track_stories where artist_id = \$1::uuid and track_key = \$2/);
    expect(text).toMatch(/order by created_at desc, position$/);
    expect(params).toEqual(["a1", "bilongo"]);
  });
});
