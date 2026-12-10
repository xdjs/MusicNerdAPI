import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import type { NewStory } from "@/lib/stories/generate/types";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({
  db: { transaction: async (fn: (tx: unknown) => unknown) => fn({ execute }) },
}));
const { saveStorySet } = await import("@/lib/stories/generate/saveStorySet");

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

describe("saveStorySet", () => {
  it("adds the new stories after the existing ones and never deletes", async () => {
    execute.mockResolvedValueOnce([
      { source_url: "https://a.example/1", cta_url: null, position: 0 },
      { source_url: null, cta_url: "https://x.bandcamp.com", position: 4 },
    ]);
    const added = await saveStorySet("a1", "j1", [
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
      expect.arrayContaining(["a1", 5, "artist", "https://a.example/2"]),
    );
    expect(sql.at(-1)?.text).toMatch(/update artist_research_jobs set status = 'done'/);
  });

  it("starts at position 0 for an artist with no stories", async () => {
    await saveStorySet("a1", "j1", [story("artist", "https://a.example/1")]);
    const insert = statements().find(s => s.text.startsWith("insert"));
    expect(insert?.params).toEqual(expect.arrayContaining([0]));
  });

  it("only finishes the job when there is no new set", async () => {
    expect(await saveStorySet("a1", "j1", null)).toBe(0);
    expect(statements().map(s => s.text)).toEqual([
      expect.stringMatching(/^update artist_research_jobs/),
    ]);
  });

  it("adds a track's set to track_stories, its about-the-track stories as kind track", async () => {
    await saveStorySet(
      "a1",
      "j1",
      [story("artist", "https://a.example/1"), story("discovery", "https://b.example")],
      {
        track: "Bilongo",
        album: null,
      },
    );
    const sql = statements();
    expect(sql[0].text).toMatch(
      /from track_stories where artist_id = \$1::uuid and track_key = \$2/,
    );
    const inserts = sql.filter(s => s.text.startsWith("insert into track_stories"));
    expect(inserts).toHaveLength(2);
    expect(inserts[0].params).toEqual(
      expect.arrayContaining(["a1", "Bilongo", "bilongo", "track"]),
    );
    expect(inserts[1].params).toEqual(expect.arrayContaining(["discovery"]));
  });
});
