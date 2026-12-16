import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const client = new PGlite();
const driver = drizzle(client);
vi.mock("@/lib/db/db", () => ({
  db: {
    execute: async (q: Parameters<typeof driver.execute>[0]) => (await driver.execute(q)).rows,
  },
}));
vi.mock("@/lib/sourcePublication/publicVaultSourceSql", async () => {
  const { sql } = await import("drizzle-orm");
  return { publicVaultSourceSql: () => sql`v.publication='public'` };
});
const { profileKeyUrls } = await import("../profileKeyUrls");
const artist = "00000000-0000-4000-8000-000000000001";
const id = (n: number) => `00000000-0000-4000-8000-0000000000a${n}`;

beforeAll(async () => {
  await client.exec(`create table artist_vault_sources(id uuid,artist_id uuid,status text,publication text,file_path text,url text);
    insert into artist_vault_sources values
    ('${id(1)}','${artist}','approved','public',null,'https://example.org/1'),
    ('${id(2)}','${artist}','pending','public',null,'https://example.org/2'),
    ('${id(3)}','${artist}','approved','private',null,'https://example.org/3'),
    ('${id(4)}','${artist}','approved','public','file.pdf','https://example.org/4'),
    ('${id(5)}','00000000-0000-4000-8000-000000000002','approved','public',null,'https://example.org/5')`);
}, 30000);
afterAll(() => client.close());

it("links only this artist's approved public pages, never an upload", async () => {
  const keys = [1, 2, 3, 4, 5].map(n => `profile_lore_${id(n)}`);
  expect(await profileKeyUrls(artist, [...keys, "profile_lore_x'); drop table"])).toEqual([
    [keys[0], "https://example.org/1"],
  ]);
});

it("reads a recent question's page from its key", async () => {
  const key = `profile_recent_${Buffer.from("https://example.org/r").toString("base64url")}`;
  expect(await profileKeyUrls(artist, [key])).toEqual([[key, "https://example.org/r"]]);
});
