import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, vi } from "vitest";
import type { ResearchJob } from "@/lib/research/types";
import { runStoriesGenerate } from "@/lib/stories/generate/runStoriesGenerate";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";

const db = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
const completion = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: completion }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async () => artist }));
vi.mock("@/lib/exa/fetchExaContents", () => ({ fetchExaContents: async () => [] }));
vi.mock("@/lib/stories/generate/storyPhotoOf", () => ({ storyPhotoOf: async () => null }));
// These jobs follow the full run. The first-story shortcut has its own tests.
vi.mock("@/lib/stories/generate/writeFirstStory", () => ({
  writeFirstStory: async () => undefined,
}));
vi.mock("@/lib/stories/generate/copyStoryImage", () => ({
  copyStoryImage: async (url: string) => (url === "missing" ? null : url),
}));
vi.mock("@/lib/stories/generate/buildSupportStory", () => ({
  buildSupportStory: async () => null,
}));
export const model = completion;
export const pg = new PGlite();
const store = drizzle(pg);
export const artist = { id: "10000000-0000-4000-8000-000000000001", name: "Local" };
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  db.execute.mockImplementation(store.execute.bind(store));
  db.transaction.mockImplementation(store.transaction.bind(store));
}, 30000);
afterAll(() => pg.close());

export async function job() {
  const { jobId: id } = await queueStoriesGenerate(artist.id);
  const sql = 'select *, artist_id as "artistId" from artist_research_jobs where id=$1';
  const read = async () => (await pg.query<ResearchJob>(sql, [id])).rows[0];
  return { read, run: async () => runStoriesGenerate(await read(), Date.now() + 60000) };
}
