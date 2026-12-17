import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { vaultSourceRevision } from "@/lib/lore/vaultSourceRevision";

const client = new PGlite();
vi.mock("@/lib/db/db", () => ({ db: drizzle(client) }));
const { getPublicArtistDoc } = await import("@/lib/publicLore/getPublicArtistDoc");

const [artist, source] = [1, 2].map(n => `00000000-0000-4000-8000-00000000000${n}`);
const url = "https://example.com/a";
const evidence = {
  id: source,
  url,
  origin: "research",
  publication: "inherit",
  extractedText: "T",
};
const sources = [
  { id: 1, kind: "vault", label: "A", url, revision: vaultSourceRevision(evidence) },
];
beforeAll(async () => {
  await client.exec(`create table artist_claims(artist_id uuid,status text);
create table artist_docs(artist_id uuid,content text,sources jsonb,updated_at timestamptz);
create table artist_vault_sources(id uuid,artist_id uuid,activity_id uuid,origin text,publication text,status text,url text,extracted_text text,title text,snippet text,published_at text,file_path text);
insert into artist_docs values('${artist}','Lore [1].','${JSON.stringify(sources)}','2026-10-01 12:00Z');
insert into artist_vault_sources(id,artist_id,origin,publication,status,url,extracted_text) values('${source}','${artist}','research','inherit','approved','${url}','T');`);
}, 120_000);
afterAll(() => client.close());

it("is public only for a claimed artist whose cited sources are still public", async () => {
  expect(await getPublicArtistDoc(artist)).toBeNull();
  await client.exec(`insert into artist_claims values('${artist}','approved')`);
  const doc = await getPublicArtistDoc(artist);
  expect(doc).toMatchObject({ content: "Lore [1].", sources });
  expect(doc?.updatedAt).toMatch(/^2026-10-01/);
  await client.exec("update artist_vault_sources set publication='private'");
  expect(await getPublicArtistDoc(artist)).toBeNull();
});
