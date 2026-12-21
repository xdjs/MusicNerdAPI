import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { readLevelStories } = await import("@/lib/stories/readLevelStories");

beforeEach(() =>
  execute.mockReset().mockResolvedValue([
    { id: "s1", kind: "support", created_at: "2026-12-10T15:04:05Z" },
    { id: "s2", kind: "track", created_at: "2026-12-10T15:04:05Z" },
  ]),
);

describe("readLevelStories", () => {
  it("reads one level's stories, newest first, stories added together ordered by kind", async () => {
    const rows = await readLevelStories("a1", { track: "Bilongo", album: null });
    expect(rows.map(r => r.id)).toEqual(["s2", "s1"]);
    const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
    // The row says whether another artist owns it, and the reader's own source veto applies too.
    expect(text).toMatch(/artist_id <> \$1::uuid as linked/);
    expect(text).toMatch(/from stories where artist_id = \$2::uuid and track_key is not null/);
    expect(text).toMatch(/track_key in \(\$3, \$4\) or [\s\S]* = \$5\)/);
    expect(text).toMatch(/v\.artist_id in \(stories\.artist_id, \$6::uuid\)/);
    expect(text).toMatch(/order by created_at desc$/);
    expect(text).not.toMatch(/position/);
    // The title's key (as given, and undecorated), then the title as a listener says it.
    expect(params.slice(0, 5)).toEqual(["a1", "a1", "bilongo", "bilongo", "bilongo"]);
    expect(params.slice(5).every(param => param === "a1")).toBe(true);
  });
});
