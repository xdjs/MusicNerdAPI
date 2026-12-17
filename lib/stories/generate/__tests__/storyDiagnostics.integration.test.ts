import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { ResearchJob } from "@/lib/research/types";
import { runStoriesGenerate } from "@/lib/stories/generate/runStoriesGenerate";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readArtistStories } from "@/lib/stories/readArtistStories";

const db = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
const model = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: model }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async () => artist }));
vi.mock("@/lib/stories/generate/gatherStoryResearch", () => ({
  gatherStoryResearch: async () => research,
}));
vi.mock("@/lib/exa/fetchExaContents", () => ({ fetchExaContents: async () => [] }));
vi.mock("@/lib/stories/generate/storyPhotoOf", () => ({ storyPhotoOf: async () => null }));
vi.mock("@/lib/stories/generate/copyStoryImage", () => ({
  copyStoryImage: async (url: string) => (url === "missing" ? null : url),
}));
vi.mock("@/lib/stories/generate/buildSupportStory", () => ({
  buildSupportStory: async () => null,
}));
const pg = new PGlite();
const store = drizzle(pg);
const artist = { id: "10000000-0000-4000-8000-000000000001", name: "Local" };
const proof = "An unreleased recording was tracked in a room next to a commercial bakery.";
const citations = [1, 2, 3, 4].map(index => ({
  index,
  url: "https://local.example/" + index,
  text: proof,
  title: "Private title",
  image: index === 2 ? "missing" : "https://image.example/1",
}));
const research = { artistName: artist.name, lore: "Secret text", citations };
const copy = { kind: "artist", headline: "Demo", text: "Sample", recommendedArtist: null };
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  db.execute.mockImplementation(store.execute.bind(store));
  db.transaction.mockImplementation(store.transaction.bind(store));
}, 30000);
afterAll(() => pg.close());

async function job() {
  const { jobId: id } = await queueStoriesGenerate(artist.id);
  const sql = 'select *, artist_id as "artistId" from artist_research_jobs where id=$1';
  const read = async () => (await pg.query<ResearchJob>(sql, [id])).rows[0];
  return { read, run: async () => runStoriesGenerate(await read(), Date.now() + 60000) };
}

it("persists only fixed reasons and draft references through retries and repeat generations", async () => {
  for (const repeat of [false, true]) {
    const { read, run } = await job();
    const stories = [99, 1, 1, 2, 3, 4].map(citIndex => ({ ...copy, citIndex }));
    const checks = [0, 1, 2, 3, 4].map(i => ({ index: i, supported: i !== 3, excerpt: proof }));
    model.mockResolvedValueOnce({ output: { stories } });
    await run();
    const item = (draftIndex: number, reason: string) => ({
      draftIndex,
      kind: "artist",
      citIndex: stories[draftIndex].citIndex,
      reason,
    });
    const rejections = [item(0, "missing_citation")];
    expect((await read()).state.storyDiagnostics).toEqual({ rejections, omitted: 0 });
    model.mockRejectedValueOnce(new Error("Transient"));
    await expect(run()).rejects.toThrow("Transient");
    model.mockResolvedValueOnce({ output: { checks } });
    await run();
    rejections.push(
      item(4, "unsupported"),
      item(2, "duplicate_source"),
      item(5, "not_selected"),
      item(3, "missing_image"),
    );
    if (repeat) rejections.push(item(1, "already_saved"));
    const completed = await read();
    expect(completed.status).toBe("done");
    expect(completed.state.storyDiagnostics).toEqual({ rejections, omitted: 0 });
    const result = await readArtistStories(artist.id, { track: null, album: null });
    expect(result.stories).toHaveLength(1);
    expect(JSON.stringify(result)).not.toMatch(/storyDiagnostics|unsupported|Secret text/);
  }
});

it.each(["unsupported", "missing_image"])("saves even if all drafts fail from %s", async reason => {
  const { read, run } = await job();
  const stories = [{ ...copy, citIndex: 2 }];
  const checks = [{ index: 0, supported: reason === "missing_image", excerpt: proof }];
  model.mockResolvedValueOnce({ output: { stories } });
  model.mockResolvedValueOnce({ output: { checks } });
  await run();
  await run();
  const rejections = [{ draftIndex: 0, kind: "artist", citIndex: 2, reason }];
  expect((await read()).state.storyDiagnostics).toEqual({ rejections, omitted: 0 });
});

it("keeps a checker category and location for a rejected claim, never its words", async () => {
  const { read, run } = await job();
  const stories = [
    { ...copy, citIndex: 1 },
    { ...copy, citIndex: 3 },
  ];
  model.mockResolvedValueOnce({ output: { stories } });
  const issue = { field: "headline", category: "causation" };
  const checks = [
    { index: 0, supported: false, excerpt: "", issue: { ...issue, quote: "private" } },
    { index: 1, supported: false, excerpt: "", issue: { field: "text", category: "private" } },
  ];
  model.mockResolvedValueOnce({ output: { checks } });
  const calls = model.mock.calls.length;
  await run();
  await run();
  expect(model.mock.calls.length - calls).toBe(2);
  expect((await read()).state.storyDiagnostics).toEqual({
    omitted: 0,
    rejections: [
      { draftIndex: 0, kind: "artist", citIndex: 1, reason: "unsupported", issue },
      { draftIndex: 1, kind: "artist", citIndex: 3, reason: "unsupported" },
    ],
  });
});
