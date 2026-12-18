import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { instagramStoryDryRun } from "../instagramStoryDryRun";
import {
  insertPost,
  instagramPost,
  nova,
  otherNova,
} from "@/lib/stories/__tests__/instagramPostFixture";

const m = vi.hoisted(() => ({ db: { execute: vi.fn() }, model: vi.fn(), search: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: m.db }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: m.model }));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: m.search }));
const pg = new PGlite();
const caption =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const promo =
  "My new single is OUT NOW everywhere!! Link in bio, tickets on sale, tour dates below.";

beforeAll(async () => {
  await pg.exec(
    readFileSync(new URL("../../lib/stories/__tests__/stories1759.sql", import.meta.url), "utf8"),
  );
  const store = drizzle(pg);
  m.db.execute.mockImplementation(store.execute.bind(store));
  await pg.exec(`
 alter table artist_vault_sources add column title text,add column content_type text,
   add column og_image text,add column created_at timestamptz default now();
 create table source_units(source_id uuid,artist_id uuid,source_kind text,source_revision text,
   locator text, text text,unit_index int);
 insert into artist_vault_sources(id,artist_id,url,extracted_text,title,status,publication)
 values (gen_random_uuid(),'${nova.id}','https://example.org/feature',
   'Nova recorded the first single in a bakery and borrowed a tray of spoons.','Nova','approved','public');`);
  await pg.query("insert into artists values($1,$2,$3),($4,$5,$6)", [
    nova.id,
    nova.name,
    nova.handle,
    otherNova.id,
    otherNova.name,
    otherNova.handle,
  ]);
  await pg.query(insertPost, instagramPost("1001", caption));
  await pg.query(insertPost, instagramPost("1002", promo));
  await pg.query(
    insertPost,
    instagramPost("1003", caption + " Reposted.", { raw: { isRepost: true } }),
  );
}, 30000);
afterAll(() => pg.close());

it("reports eligible captions and ranked caption passages per artist without a model or search call", async () => {
  const missing = "10000000-0000-4000-8000-000000000009";
  const report = await instagramStoryDryRun([nova.id, otherNova.id, missing, "not-an-id"]);
  expect(report).toEqual([
    {
      artistId: nova.id,
      name: "Nova",
      handle: nova.handle,
      eligibleCaptions: 2,
      savedDocuments: 1,
      passages: 2,
      captionPassages: 1,
      top: [
        {
          rank: 2,
          url: "https://www.instagram.com/p/Code1001/",
          postedAt: "2024-05-01",
          start: 0,
          end: caption.length,
          text: caption,
        },
      ],
    },
    {
      artistId: otherNova.id,
      name: "Nova",
      handle: otherNova.handle,
      eligibleCaptions: 0,
      savedDocuments: 0,
      passages: 0,
      captionPassages: 0,
      top: [],
    },
    { artistId: missing, error: "No artist with this ID" },
    { artistId: "not-an-id", error: "Not an artist ID" },
  ]);
  expect(m.model).not.toHaveBeenCalled();
  expect(m.search).not.toHaveBeenCalled();
  const statements = m.db.execute.mock.calls.map(([query]) =>
    JSON.stringify(query.queryChunks ?? query),
  );
  expect(statements.join("\n")).not.toMatch(/\b(insert|update|delete|truncate|alter|drop)\b/i);
});
