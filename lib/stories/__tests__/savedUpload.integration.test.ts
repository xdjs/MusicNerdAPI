import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { readArtistStories } from "../readArtistStories";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const target = { track: null, album: null };
const flat = () => readArtistStories(artist, target);
const grouped = () => readArtistStories(artist, target, "grouped");

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
}, 30000);
afterAll(() => pg.close());

beforeEach(async () => {
  await pg.exec(
    `truncate stories, artist_vault_sources, artist_claims, artist_vault_source_versions;
    insert into artist_vault_sources (id,artist_id,url,status,publication,origin,file_path,updated_at,extracted_text)
      select gen_random_uuid(),'${artist}','https://example.org/public/'||name||'.pdf','approved','public',
        origin,'internal/'||name,'2024-01-01','Full source'
      from (values('first','unknown'),('second','unknown')) as files(name,origin);
    insert into stories(artist_id,kind,headline,text,source_url,source_title)
      select artist_id,'artist',replace(file_path,'internal/','')||' headline',
        case when file_path='internal/first' then 'The family piano came from the school.'
          else 'A friend drew the album cover.' end,url,'PDF' from artist_vault_sources;
    insert into stories(artist_id,kind,headline,text,cta_label,cta_url)
      values ('${artist}','support','Support','Button','Support','https://example.org/shop')`,
  );
});

it("keeps two approved public PDF citations and a support button, with only the facts grouped", async () => {
  const all = (await flat()).stories;
  expect(all.filter(s => s.kind === "artist")).toHaveLength(2);
  expect(all.filter(s => s.kind === "support")).toHaveLength(1);
  const { stories: groups, support } = await grouped();
  expect(support).toMatchObject({ kind: "support", cta: { url: "https://example.org/shop" } });
  expect(groups.artist).toHaveLength(2);
  expect(groups.track).toEqual([]);
  expect(groups.album).toEqual([]);
  expect(JSON.stringify([all, groups])).not.toMatch(/internal\/|Full source|file_path|snapshot/);
  expect((await pg.query("select id from artist_research_jobs")).rows).toEqual([]);
});

it("keeps explicit uploads and rejects both a private and a rejected source immediately", async () => {
  await pg.exec("update artist_vault_sources set origin='upload'");
  expect((await grouped()).stories.artist).toHaveLength(2);
  await pg.exec(
    "update artist_vault_sources set publication='private' where file_path='internal/first'",
  );
  expect((await grouped()).stories.artist).toMatchObject([{ headline: "second headline" }]);
  await pg.exec(
    "update artist_vault_sources set status='rejected' where file_path='internal/second'",
  );
  expect((await flat()).stories).toMatchObject([{ kind: "support" }]);
  expect((await grouped()).stories.artist).toEqual([]);
});

it("does not infer permission from an upload alone", async () => {
  await pg.exec("update artist_vault_sources set origin='upload', publication='inherit'");
  expect((await flat()).stories).toMatchObject([{ kind: "support" }]);
  await pg.query("insert into artist_claims values($1,'approved')", [artist]);
  expect((await grouped()).stories.artist).toHaveLength(2);
  await pg.exec("update artist_vault_sources set publication='private'");
  expect((await grouped()).stories.artist).toEqual([]);
});

it("does not expose credentials or temporary signed URLs as file citations", async () => {
  await pg.exec(`update stories set source_url=source_url||'?token=secret' where kind='artist';
    update artist_vault_sources set url=url||'?token=secret'`);
  expect((await flat()).stories).toMatchObject([{ kind: "support" }]);
  expect((await grouped()).stories.artist).toEqual([]);
});
