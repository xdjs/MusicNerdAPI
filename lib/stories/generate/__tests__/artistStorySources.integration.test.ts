import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { artistStorySources } from "../artistStorySources";
import { publicStoryDocuments } from "../publicStoryDocuments";

const db = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const doc = "20000000-0000-4000-8000-000000000001";
const proof = "Low recorded the original single in the hall after an amplifier broke.";
const url = "https://label.example/book.pdf";
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  const store = drizzle(pg);
  db.execute.mockImplementation(store.execute.bind(store));
  await pg.exec(`
 alter table artist_vault_sources add column created_at timestamptz default now(),
   add column title text,add column og_image text,add column content_type text;
 create table source_units(source_id uuid,artist_id uuid,source_kind text,source_revision text,
   locator text, text text,unit_index int,tokens int);
 insert into artist_vault_sources(id,artist_id,url,extracted_text,status,publication,origin,content_type)
 values ('${doc}','${artist}','${url}',repeat('intro ',2000)||'${proof}','approved','public','upload','application/pdf'),
 (gen_random_uuid(),'${artist}','https://blocked.example/','Private','approved','private','upload',null),
 (gen_random_uuid(),'${artist}','https://pending.example/','Pending','pending','public','upload',null),
 (gen_random_uuid(),gen_random_uuid(),'https://other.example/','Other','approved','public','upload',null);
 insert into source_units values('${doc}','${artist}','vault','stale','p.2','obsolete',1,100);
 `);
}, 30000);
afterAll(() => pg.close());

it("ignores private sources and falls back to complete current text for an out-of-date PDF index", async () => {
  const sources = await artistStorySources(artist);
  expect(sources).toHaveLength(1);
  expect(sources[0]).toMatchObject({ url, vault: { sourceId: doc } });
  expect(sources[0].text.indexOf(proof)).toBeGreaterThan(10000);
  expect(sources[0].text).not.toContain("obsolete");
  await pg.query("update source_units set source_revision=$1,locator='p.32',text=$2", [
    sources[0].vault?.revision,
    proof,
  ]);
  const indexed = await artistStorySources(artist);
  expect(indexed[0]).toMatchObject({ text: proof, locator: "p.32", url });
});

it("vetoes search aliases of a private URL and previously used artist sources", async () => {
  await pg.exec(`insert into stories(artist_id,kind,headline,text,source_url,source_title)
  values ('${artist}','artist','Low','t','https://used.example/','Used')`);
  const pages = [
    "https://www.blocked.example/?utm_x=1",
    "https://used.example/#fragment",
    "https://ok.example/",
  ].map(url => ({
    url,
    title: "Low",
    text: proof,
    image: null,
  }));
  expect(await publicStoryDocuments(artist, pages)).toEqual([pages[2]]);
});
