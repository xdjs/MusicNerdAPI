import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

const client = new PGlite();
vi.mock("@/lib/db/db", () => ({ db: drizzle(client) }));
const { getPublicSourceIds } = await import("@/lib/artistPage/getPublicSourceIds");

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [artist, inherited, published, hidden, trusted, event] = [1, 2, 3, 4, 5, 6].map(uuid);
beforeAll(async () => {
  await client.exec(`create table artist_claims(id uuid,artist_id uuid,status text);
create table artist_activity_events(id uuid,artist_id uuid,source_id uuid,actor_kind text,actor_user_id uuid,trigger text,action text);
create table artist_vault_sources(id uuid,artist_id uuid,activity_id uuid,origin text,publication text,status text);
insert into artist_vault_sources values
 ('${inherited}','${artist}',null,'research','inherit','approved'),
 ('${published}','${artist}',null,'research','public','approved'),
 ('${hidden}','${artist}',null,'research','private','approved'),
 ('${trusted}','${artist}','${event}','submission','inherit','approved');
insert into artist_activity_events values('${event}','${artist}','${trusted}','user','${uuid(9)}','trusted_submission','source_submission');`);
}, 120_000);
afterAll(() => client.close());

it("shows published and trusted sources before a claim, and all but private after", async () => {
  expect(await getPublicSourceIds(artist)).toEqual(new Set([published, trusted]));
  await client.exec(`insert into artist_claims values('${uuid(7)}','${artist}','approved')`);
  expect(await getPublicSourceIds(artist)).toEqual(new Set([inherited, published, trusted]));
});
