import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { readGroupedTitles } from "../read/readGroupedTitles";
import { readQuerySchema } from "../read/schemas";
import { readArtistStories } from "../readArtistStories";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const target = { track: "Song", album: "Album" };
const grouped = () =>
  readGroupedTitles(artist, readQuerySchema.parse({ ...target, groupBy: "scope" }));
const flat = () => readArtistStories(artist, target);
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
  await pg.query(
    `insert into stories
    (artist_id,track_key,album_key,kind,headline,text,source_url,source_title)
    values ($1,'song','album','track','Song','Song detail','https://www.example.org/a/?utm_source=test#section','A'),
           ($1,null,'album','album','Record','Album detail','https://example.org/b','B'),
           ($1,null,null,'artist','Artist','Profile','https://example.org/c','C')`,
    [artist],
  );
}, 30000);
beforeEach(async () => {
  await pg.exec("truncate artist_vault_sources, artist_social_posts, artist_claims");
});
afterAll(async () => {
  await pg.close();
});
const source = (publication: string, url = "https://example.org/a") =>
  pg.query(
    `insert into artist_vault_sources(artist_id, url, publication, status, updated_at)
            values ($1, $2, $3, 'approved', '2001-01-01')`,
    [artist, url, publication],
  );

it("falls through to album then artist when sources go private, in both formats", async () => {
  await source("public");
  expect((await grouped()).stories.track).toHaveLength(1);
  await pg.exec("update artist_vault_sources set publication='private'");
  expect((await grouped()).stories).toMatchObject({ track: [], album: [{ kind: "album" }] });
  expect((await flat()).stories).toMatchObject([{ kind: "album" }]);
  await source("private", "https://example.org/b");
  expect((await grouped()).stories).toEqual({
    track: [],
    album: [],
    artist: (await flat()).stories,
  });
  expect((await flat()).stories).toMatchObject([{ kind: "artist" }]);
  await source("private", "https://example.org/c");
  expect((await grouped()).stories).toEqual({ track: [], album: [], artist: [] });
  expect((await flat()).stories).toEqual([]);
  expect((await pg.query("select * from artist_research_jobs")).rows).toHaveLength(0);
});
it("respects inheritance and blocks a changed or unapproved original", async () => {
  await source("inherit");
  expect((await grouped()).stories.track).toEqual([]);
  await pg.query("insert into artist_claims values($1,'approved')", [artist]);
  expect((await grouped()).stories.track).toHaveLength(1);
  await pg.exec("update artist_vault_sources set status='rejected'");
  expect((await grouped()).stories.track).toEqual([]);
  await pg.exec(
    "update artist_vault_sources set status='approved', updated_at=(select max(created_at) from stories) + interval '1 second'",
  );
  expect((await grouped()).stories.track).toEqual([]);
});
it("keeps independent content, query parameters and artist permissions separate", async () => {
  await source("private", "https://example.org/a?view=notes");
  await source("private", "https://example.org/A");
  await pg.exec(
    "insert into artist_vault_sources(artist_id,url,publication) values(gen_random_uuid(),'https://example.org/a','private')",
  );
  expect((await grouped()).stories.track).toHaveLength(1);
});
it.each([
  '{"isRepost":true}',
  '{"isRepost":"true"}',
  '{"isRetweet":"true"}',
  '{"isRetweet":true}',
  '{"private":true}',
  '{"isPrivate":true}',
])("withholds a matching social citation with %s", async raw => {
  await pg.query(
    "insert into artist_social_posts values($1,'https://EXAMPLE.org/b/',true,$2::jsonb)",
    [artist, raw],
  );
  expect((await grouped()).stories.album).toHaveLength(0);
  expect((await grouped()).stories.track).toHaveLength(1);
});
