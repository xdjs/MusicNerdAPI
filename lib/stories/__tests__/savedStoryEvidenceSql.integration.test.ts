import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { readArtistStories } from "../readArtistStories";
import { saveStories } from "../generate/saveStories";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const job = "20000000-0000-4000-8000-000000000001";
const target = { track: null, album: null };
const flat = () => readArtistStories(artist, target);
const grouped = () => readArtistStories(artist, target, "grouped");
const next = {
  kind: "artist" as const,
  headline: "Corrected",
  text: "New detail",
  sourceTitle: "Article",
  sourceUrl: "https://example.org/notes",
  imageUrl: null,
  ctaLabel: null,
  ctaUrl: null,
};
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
}, 30000);
afterAll(() => pg.close());
beforeEach(async () => {
  await pg.exec(
    `truncate artist_vault_source_versions,artist_vault_sources,stories;
 insert into artist_vault_sources(id,artist_id,url,publication,status,extracted_text,updated_at)
 values(gen_random_uuid(),'${artist}','https://example.org/notes','public','approved','Original','2024-01-01');
 insert into stories(artist_id,kind,headline,text,source_url,source_title,created_at)
 select artist_id,'artist','Old','First detail',url,'Article','2025-01-01' from artist_vault_sources`,
  );
});
const retain = () =>
  pg.exec(`insert into artist_vault_source_versions
 select id,artist_id,'2025-02-01',jsonb_build_object('url',url,'extractedText',extracted_text,'snippet',snippet)
 from artist_vault_sources`);
it("keeps metadata edits and re-saving the same text, including in the duplicate check", async () => {
  await retain();
  await pg.exec("update artist_vault_sources set origin='upload', updated_at=now()");
  expect((await flat()).stories).toMatchObject([{ headline: "Old" }]);
  expect((await grouped()).stories.artist).toHaveLength(1);
  expect(await saveStories(artist, job, [next])).toBe(0);
});
it("hides a changed original, permits a verified replacement and retains the prior row", async () => {
  await retain();
  await pg.exec(
    "update artist_vault_sources set extracted_text='Corrected source',updated_at=now()",
  );
  expect((await flat()).stories).toEqual([]);
  expect((await grouped()).stories.artist).toEqual([]);
  expect(await saveStories(artist, job, [next])).toBe(1);
  expect((await flat()).stories).toMatchObject([{ headline: "Corrected" }]);
  expect(await saveStories(artist, job, [next])).toBe(0);
  expect((await pg.query("select id from stories")).rows).toHaveLength(2);
});
it("detects changed text without a timestamp bump and a later metadata save", async () => {
  await retain();
  await pg.exec("update artist_vault_sources set extracted_text=null");
  await retain();
  expect((await flat()).stories).toEqual([]);
});
it("keeps older history and other artists from blocking the same page", async () => {
  await retain();
  await pg.exec(`update artist_vault_source_versions set captured_at='2024-12-01';
 update artist_vault_sources set extracted_text='Original at writing';
 insert into artist_vault_source_versions select source_id,gen_random_uuid(),now(),snapshot from artist_vault_source_versions`);
  expect((await grouped()).stories.artist).toHaveLength(1);
});
it("does not mistake a moved private original for a standalone web link", async () => {
  await retain();
  await pg.exec(
    "update artist_vault_sources set publication='private',url='https://example.org/other'",
  );
  expect((await flat()).stories).toEqual([]);
});
it("does not treat snippet changes as new evidence when the full text is available", async () => {
  await retain();
  await pg.exec("update artist_vault_sources set snippet='A new summary',updated_at=now()");
  expect((await flat()).stories).toHaveLength(1);
});
it("checks the snippet when it was the only stored text", async () => {
  await pg.exec("update artist_vault_sources set extracted_text=null, snippet='One'");
  await retain();
  await pg.exec("update artist_vault_sources set snippet='Two'");
  expect((await grouped()).stories.artist).toEqual([]);
});
