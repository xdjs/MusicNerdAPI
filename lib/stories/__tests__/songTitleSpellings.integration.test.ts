import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { getArtistStoriesHandler } from "../getArtistStoriesHandler";
import { songTitleSaid } from "../songTitleSaid";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async (id: string) => ({ id }) }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const tracks = async (track: string) => {
  const url = `http://localhost/api/artist/${artist}/stories?${new URLSearchParams({ track })}`;
  const res = await getArtistStoriesHandler(new Request(url), artist);
  expect(res.status).toBe(200);
  return ((await res.json()).stories.track as { headline: string }[]).map(s => s.headline);
};
const save = (title: string, headline: string) =>
  pg.query(
    `insert into stories(artist_id,track_title,track_key,kind,headline,text,source_url,source_title)
     values($1,$2,lower($2),'track',$3,'T','https://example.org/'||md5($3),'S')`,
    [artist, title, headline],
  );

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
}, 30000);
beforeEach(async () => {
  await pg.exec("truncate stories, artist_vault_sources, artist_research_jobs");
});
afterAll(() => pg.close());

it("reads a song's stories under another service's spelling of its title", async () => {
  // Saved under one service's title; a listener on another asks by theirs.
  await save("Peaches & Cream", "saved with an ampersand");
  for (const asked of [
    "Peaches and Cream",
    "Peaches & Cream",
    "Peaches & Cream (feat. P. Diddy)",
    "peaches AND cream - Single",
    "Peaches + Cream",
  ])
    expect(await tracks(asked)).toEqual(["saved with an ampersand"]);
  // A different song stays a different song.
  for (const other of ["Peaches", "Cream", "Peaches and Creme"])
    expect(await tracks(other)).toEqual([]);
});

it("agrees with the check that lets a song be researched", async () => {
  // Whatever two titles the check calls the same song, the read finds under either.
  const pairs = [
    ["I'm Not In Love", "I’m Not in Love"],
    ["Rock & Roll (Remastered)", "Rock and Roll"],
    ["Me + You", "Me & You"],
  ];
  for (const [saved, asked] of pairs) {
    await pg.exec("truncate stories");
    expect(songTitleSaid(saved)).toBe(songTitleSaid(asked));
    await save(saved, saved);
    expect(await tracks(asked)).toEqual([saved]);
  }
});
