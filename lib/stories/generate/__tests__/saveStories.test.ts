import { describe, it, expect, vi, beforeEach } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import type { NewStory } from "@/lib/stories/generate/types";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({
  db: { transaction: async (fn: (tx: unknown) => unknown) => fn({ execute }) },
}));
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/analytics/trackStoryResearch", () => ({ trackStoryResearch: track }));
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
    const inserts = sql.filter(s => s.text.startsWith("insert into stories"));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].params).toEqual(
      expect.arrayContaining(["a1", "artist", "https://a.example/2"]),
    );
    expect(sql.at(-1)?.text).toMatch(/update artist_research_jobs set status = 'done'/);
  });

  it("never reads or writes position", async () => {
    execute.mockResolvedValueOnce([]);
    await saveStories("a1", "j1", [story("artist", "https://a.example/1")]);
    expect(statements().some(s => /position/.test(s.text))).toBe(false);
  });

  it("counts the stories the job saved earlier when it finishes", async () => {
    await saveStories("a1", "j1", [], undefined, undefined, 3);
    expect(track).toHaveBeenLastCalledWith({ phase: "finish", result: "saved", stories: 3 });
    await saveStories("a1", "j1", null);
    expect(track).toHaveBeenLastCalledWith({ phase: "finish", result: "empty", stories: 0 });
  });

  it("only finishes the job when there are no new stories", async () => {
    expect(await saveStories("a1", "j1", null)).toBe(0);
    expect(statements().map(s => s.text)).toEqual([
      expect.stringMatching(/^update artist_research_jobs/),
    ]);
  });

  it("saves a track's stories in TV's shape, each with the track's key, kinds as written", async () => {
    await saveStories(
      "a1",
      "j1",
      [
        story("artist", "https://a.example/1"),
        story("track", "https://t.example/1"),
        story("discovery", "https://b.example"),
      ],
      { track: "Bilongo", album: null },
    );
    const sql = statements();
    expect(sql[0].text).toMatch(/from stories where artist_id = \$1::uuid and track_key = \$2/);
    const inserts = sql.filter(s => s.text.startsWith("insert into stories"));
    expect(
      inserts.map(i => i.params.find(p => ["artist", "track", "discovery"].includes(p as string))),
    ).toEqual(["artist", "track", "discovery"]);
    for (const i of inserts)
      expect(i.params).toEqual(expect.arrayContaining(["Bilongo", "bilongo"]));
  });
});

it("adds its receipts to the ones an earlier slice kept", async () => {
  const origin = { start: 0, end: 9, digest: "d".repeat(64) };
  execute
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([{ id: "11111111-2222-4333-8444-555555555555" }]);
  await saveStories("a1", "j1", [
    { ...story("artist", "https://a.example/9"), origin, independent: true },
  ]);
  expect(statements().at(-1)?.text).toMatch(
    /coalesce\(state->'storyEvidence', '\{\}'::jsonb\) \|\|/,
  );
});
