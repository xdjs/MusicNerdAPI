import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { saveStories } from "@/lib/stories/generate/saveStories";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readArtistStories } from "@/lib/stories/readArtistStories";
import * as levels from "@/lib/stories/readLevelStories";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
const pg = new PGlite();
const db = drizzle(pg);
const artist = "10000000-0000-4000-8000-000000000001";
const target = { track: "Born Again", album: "Highway To Hell" };
const story = {
  kind: "track" as const,
  headline: "Local recording",
  text: "Synthetic test story",
  sourceUrl: "https://label.example/born-again",
  sourceTitle: "Test label",
  imageUrl: null,
  ctaLabel: null,
  ctaUrl: null,
};

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
}, 30000);
beforeEach(async () => {
  await pg.exec("truncate stories, artist_research_jobs");
});
afterAll(async () => {
  await pg.close();
});

it.each(["track", "album", "artist"])(
  "keeps polling if the worker saves just after the %s read",
  async level => {
    const { jobId } = await queueStoriesGenerate(artist, target);
    const original = levels.readLevelStories;
    let saved = false;
    // Force the commit at a precise point. Both the empty lookup and save use real SQL.
    const spy = vi.spyOn(levels, "readLevelStories").mockImplementation(async (id, scope) => {
      const rows = await original(id, scope);
      const reading = scope.track ? "track" : scope.album ? "album" : "artist";
      if (reading === level) {
        expect(rows).toEqual([]);
        expect(await saveStories(artist, jobId, [story], target)).toBe(1);
        saved = true;
      }
      return rows;
    });
    try {
      const during = await readArtistStories(artist, target);
      expect(saved).toBe(true);
      expect(during).toEqual({ generating: true, stories: [] });
    } finally {
      spy.mockRestore();
    }
    expect(await readArtistStories(artist, target)).toMatchObject({
      generating: false,
      stories: [{ kind: "track", text: story.text }],
    });
  },
);
