import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import type { ResearchJob } from "@/lib/research/types";
import { INSTAGRAM_CAPTION_RULES } from "../const";
import { runStoriesGenerate } from "../runStoriesGenerate";
import { storiesJobStateSchema } from "../schemas";
import { queueStoriesGenerate } from "../../queueStoriesGenerate";
import { readArtistStories } from "../../readArtistStories";
import { insertPost, instagramPost, nova } from "../../__tests__/instagramPostFixture";

const m = vi.hoisted(() => ({
  db: { execute: vi.fn(), transaction: vi.fn() },
  model: vi.fn(),
  search: vi.fn(),
  preview: vi.fn(),
  copy: vi.fn(),
}));
vi.mock("@/lib/db/db", () => ({ db: m.db }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: m.model }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async () => nova }));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
vi.mock("@/lib/exa/fetchExaContents", () => ({ fetchExaContents: async () => [] }));
vi.mock("@/lib/pages/fetchOgPreview", () => ({ fetchOgPreview: m.preview }));
vi.mock("@/lib/stories/generate/copyStoryImage", () => ({ copyStoryImage: m.copy }));
vi.mock("@/lib/stories/generate/storyPhotoOf", () => ({
  storyPhotoOf: async () => "https://images.example/nova.jpg",
}));
vi.mock("@/lib/stories/generate/buildSupportStory", () => ({
  buildSupportStory: async () => null,
}));
const pg = new PGlite();
const caption =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const promo =
  "My new single is OUT NOW everywhere!! Link in bio, tickets on sale, tour dates below.";
const note = "Caption posted from the artist's own Instagram account @nova.music on 2024-05-01.";
const link = "https://www.instagram.com/p/Code1001/";
const target = { track: null, album: null };

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  const store = drizzle(pg);
  m.db.execute.mockImplementation(store.execute.bind(store));
  m.db.transaction.mockImplementation(store.transaction.bind(store));
  await pg.exec(`
 alter table artist_vault_sources add column title text,add column content_type text,
   add column og_image text,add column created_at timestamptz default now();
 create table source_units(source_id uuid,artist_id uuid,source_kind text,source_revision text,
   locator text, text text,unit_index int);`);
  await pg.query("insert into artists values($1,$2,$3)", [nova.id, nova.name, nova.handle]);
  await pg.query(insertPost, instagramPost("1001", caption));
  await pg.query(insertPost, instagramPost("1002", promo));
}, 30000);
afterAll(() => pg.close());

it("takes a saved caption from the reader to the feed with one account context, then retracts it", async () => {
  m.search.mockResolvedValue([]);
  const { jobId: id } = await queueStoriesGenerate(nova.id);
  const read = async () =>
    (
      await pg.query<ResearchJob>(
        'select *, artist_id as "artistId" from artist_research_jobs where id=$1',
        [id],
      )
    ).rows[0];
  const run = async () => runStoriesGenerate(await read(), Date.now() + 60000);

  m.model.mockImplementationOnce(({ prompt, instructions }) => {
    const { passages } = JSON.parse(prompt);
    expect(passages).toEqual([[1, 1, "@nova.music on Instagram", caption, note]]);
    expect(instructions).toContain(INSTAGRAM_CAPTION_RULES);
    return { output: { artist: [1], discovery: [] } };
  });
  m.model.mockImplementationOnce(({ prompt, instructions }) => {
    expect(JSON.parse(prompt)).toMatchObject({ passage: caption, sourceNote: note });
    expect(instructions).toContain(INSTAGRAM_CAPTION_RULES);
    return {
      output: {
        headline: "Nova wrote a song in a grandmother's kitchen",
        text: "Her old piano was recorded for the intro.",
        recommendedArtist: null,
      },
    };
  });
  expect((await run()).done).toBe(false);
  expect(m.search).toHaveBeenCalledTimes(1);
  const state = storiesJobStateSchema.parse((await read()).state);
  expect(state.research.citations).toMatchObject([
    {
      url: link,
      image: null,
      text: caption,
      origin: { start: 0, end: caption.length, instagram: { postId: "1001", handle: nova.handle } },
    },
  ]);

  m.model.mockImplementationOnce(({ prompt, instructions }) => {
    expect(JSON.parse(prompt)).toMatchObject([{ document: caption, sourceNote: note }]);
    expect(instructions).toContain(INSTAGRAM_CAPTION_RULES);
    return { output: { checks: [{ index: 0, supported: true, excerpt: caption.slice(0, 60) }] } };
  });
  expect((await run()).done).toBe(true);
  expect(m.model).toHaveBeenCalledTimes(3);
  const feed = await readArtistStories(nova.id, target);
  expect(feed.stories).toMatchObject([
    {
      kind: "artist",
      headline: "Nova wrote a song in a grandmother's kitchen",
      source: { url: link, title: "@nova.music on Instagram" },
      imageUrl: "https://images.example/nova.jpg",
    },
  ]);
  expect(JSON.stringify(feed)).not.toMatch(/SECRET|cdninstagram|revision|digest|postId/);
  expect(m.preview).not.toHaveBeenCalled();
  expect(m.copy).not.toHaveBeenCalled();

  await pg.exec("delete from artist_social_posts where platform_post_id='1001'");
  expect((await readArtistStories(nova.id, target)).stories).toEqual([]);
  expect((await readArtistStories(nova.id, target, "grouped")).stories.artist).toEqual([]);
});
