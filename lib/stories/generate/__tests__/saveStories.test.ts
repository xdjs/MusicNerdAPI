import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import type { NewStory } from "@/lib/stories/generate/types";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({
  db: { transaction: async (fn: (tx: unknown) => unknown) => fn({ execute }) },
}));
const { saveStories } = await import("@/lib/stories/generate/saveStories");

const story = (kind: NewStory["kind"], sourceUrl: string | null, ctaUrl: string | null = null) =>
  ({
    kind,
    headline: "H",
    text: "T",
    sourceUrl,
    sourceTitle: sourceUrl && "S",
    imageUrl: null,
    ctaLabel: ctaUrl && "Buy",
    ctaUrl,
  }) as NewStory;
const statements = () => execute.mock.calls.map(([q]) => renderSql(q as SQL));

beforeEach(() => execute.mockReset().mockResolvedValue([]));

describe("saveStories", () => {
  it("adds the new stories after the existing ones and never deletes", async () => {
    execute.mockResolvedValueOnce([
      { source_url: "https://a.example/1", cta_url: null },
      { source_url: null, cta_url: "https://x.bandcamp.com" },
    ]);
    const added = await saveStories("a1", "j1", [
      story("artist", "https://a.example/2"),
      story("artist", "https://a.example/1"),
      story("support", null, "https://x.bandcamp.com"),
    ]);
    expect(added).toBe(1);
    const sql = statements();
    expect(sql.some(s => /delete/i.test(s.text))).toBe(false);
    const inserts = sql.filter(s => s.text.startsWith("insert into artist_stories"));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].params).toEqual(
      expect.arrayContaining(["a1", "artist", "https://a.example/2"]),
    );
    expect(sql.at(-1)?.text).toMatch(/update artist_research_jobs set status = 'done'/);
  });

  it("writes no position (stories are ordered by created_at, then kind)", async () => {
    await saveStories("a1", "j1", [story("artist", "https://a.example/1")]);
    const sql = statements();
    expect(sql.every(s => !/position/.test(s.text))).toBe(true);
  });

  it("only finishes the job when there are no new stories", async () => {
    expect(await saveStories("a1", "j1", null)).toBe(0);
    expect(statements().map(s => s.text)).toEqual([
      expect.stringMatching(/^update artist_research_jobs/),
    ]);
  });
});
