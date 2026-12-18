import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { artistInstagramSources } from "../generate/artistInstagramSources";
import { artistPassages } from "../generate/artistPassages";
import { artistStoryHistory } from "../generate/artistStoryHistory";
import { publicStoryDocuments } from "../generate/publicStoryDocuments";
import { saveStories } from "../generate/saveStories";
import type { NewStory } from "../generate/types";
import { queueStoriesGenerate } from "../queueStoriesGenerate";
import { readArtistStories } from "../readArtistStories";
import { insertPost, instagramPost, nova, otherNova, retractions } from "./instagramPostFixture";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
const pg = new PGlite();
const caption =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const target = { track: null, album: null };
const link = "https://www.instagram.com/p/Code1001/";
const headlines = async (artistId = nova.id) => {
  const flat = (await readArtistStories(artistId, target)).stories.map(s => s.headline);
  const grouped = await readArtistStories(artistId, target, "grouped");
  expect(grouped.stories.artist.map(s => s.headline)).toEqual(
    flat.filter(h => h !== "Support Nova"),
  );
  return flat;
};
const fromCaption = async (headline: string): Promise<NewStory> => {
  const [page] = artistPassages(nova.name, await artistInstagramSources(nova.id));
  return {
    kind: "artist",
    headline,
    text: "The intro uses an old piano.",
    sourceTitle: page.title,
    sourceUrl: page.url,
    imageUrl: null,
    ctaUrl: null,
    ctaLabel: null,
    origin: page.origin,
  };
};
const save = async (stories: NewStory[], artistId = nova.id) =>
  saveStories(artistId, (await queueStoriesGenerate(artistId)).jobId, stories);

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
}, 30000);
beforeEach(async () => {
  await pg.exec("truncate artist_social_posts, artists, stories, artist_research_jobs");
  await pg.query("insert into artists values($1,$2,$3),($4,$5,$6)", [
    nova.id,
    nova.name,
    nova.handle,
    otherNova.id,
    otherNova.name,
    otherNova.handle,
  ]);
  await pg.query(insertPost, instagramPost("1001", caption));
  await pg.query(
    `insert into stories(artist_id,kind,headline,text,source_url,source_title,cta_label,cta_url,created_at)
     values ($1,'artist','From an article','Detail','https://example.org/feature','Feature',null,null,'2024-01-01'),
            ($1,'support','Support Nova','Buy the record',null,null,'Support','https://nova.example/shop','2024-01-02')`,
    [nova.id],
  );
  expect(await save([await fromCaption("From a caption")])).toBe(1);
});
afterAll(() => pg.close());

it("shows a caption story with the public permalink and no private provenance", async () => {
  const feed = await readArtistStories(nova.id, target);
  expect(feed.stories.find(s => s.headline === "From a caption")).toMatchObject({
    kind: "artist",
    source: { url: link, title: "@nova.music on Instagram" },
    imageUrl: null,
  });
  expect(JSON.stringify(feed)).not.toMatch(/revision|digest|postId|handle|postedAt|SECRET/);
  expect((await artistStoryHistory(nova.id)).map(s => s.headline)).toContain("From a caption");
});

it.each(retractions)("stops serving the saved story when %s", async (_, change) => {
  expect(await headlines()).toEqual(["From a caption", "Support Nova", "From an article"]);
  await pg.exec(change);
  expect(await headlines()).toEqual(["Support Nova", "From an article"]);
  expect((await artistStoryHistory(nova.id)).map(s => s.headline)).toEqual(["From an article"]);
  expect((await pg.query("select 1 from stories")).rows).toHaveLength(3);
});

it("serves the story again when a private flag is lifted, and nothing was deleted", async () => {
  await pg.exec(retractions[3][1]);
  expect(await headlines()).not.toContain("From a caption");
  await pg.exec("update artist_social_posts set raw=raw-'isPrivate'");
  expect(await headlines()).toContain("From a caption");
});

it("replaces a story about an edited caption only through a newly checked passage", async () => {
  await pg.exec(retractions[1][1]);
  expect(await headlines()).not.toContain("From a caption");
  const docs = await artistInstagramSources(nova.id);
  expect(await publicStoryDocuments(nova.id, docs)).toEqual(docs);
  expect(await save([await fromCaption("From the edited caption")])).toBe(1);
  expect(await headlines()).toEqual(["From the edited caption", "Support Nova", "From an article"]);
});

it("does not offer a caption that already has a current story", async () => {
  expect(await publicStoryDocuments(nova.id, await artistInstagramSources(nova.id))).toEqual([]);
});

it("withholds an Instagram link that no checked caption stands behind", async () => {
  await pg.query(
    `insert into stories(artist_id,kind,headline,text,source_url,source_title)
     values ($1,'artist','Legacy link','Detail','https://instagram.com/p/Code1001','Instagram'),
            ($1,'artist','Unknown post','Detail','https://www.instagram.com/reel/Nowhere/','Instagram'),
            ($2,'artist','Namesake','Detail',$3,'Instagram')`,
    [nova.id, otherNova.id, link],
  );
  expect(await headlines()).toEqual(["From a caption", "Support Nova", "From an article"]);
  expect(await headlines(otherNova.id)).toEqual([]);
});

it("keeps a namesake's story apart even when both profiles saved the same post", async () => {
  await pg.query(
    insertPost,
    instagramPost("1001", caption, { artistId: otherNova.id, own: false }),
  );
  await pg.query(
    `insert into stories(id,artist_id,kind,headline,text,source_url,source_title)
     select gen_random_uuid(),$1,'artist','Namesake','Detail',source_url,source_title
     from stories where headline='From a caption'`,
    [otherNova.id],
  );
  await pg.query(
    `insert into artist_research_jobs(artist_id,kind,status,state)
     select $1,'stories_generate','done',
       jsonb_build_object('storyEvidence',jsonb_build_object(
         (select id::text from stories where headline='Namesake'),
         (select value from artist_research_jobs j, jsonb_each_text(j.state->'storyEvidence') limit 1)))`,
    [otherNova.id],
  );
  expect(await headlines(otherNova.id)).toEqual([]);
  expect(await headlines()).toContain("From a caption");
});

it("leaves ordinary links and the support card alone when the artist has no saved posts", async () => {
  await pg.exec("truncate artist_social_posts");
  expect(await headlines()).toEqual(["Support Nova", "From an article"]);
  await pg.exec("truncate artists");
  expect(await headlines()).toEqual(["Support Nova", "From an article"]);
});
