import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { getArtistStoriesHandler } from "../getArtistStoriesHandler";
import { queueStoriesGenerate } from "../queueStoriesGenerate";
import { saveStories } from "../generate/saveStories";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async (id: string) => ({ id }) }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const target = { track: "Born Again", album: "Highway To Hell" };
const url = "http://localhost/api/artist/" + artist + "/stories?" + new URLSearchParams(target);
const read = async (group = true) => {
  const res = await getArtistStoriesHandler(
    new Request(url + (group ? "&groupBy=scope" : "")),
    artist,
  );
  expect(res.status).toBe(200);
  expect(res.headers.get("cache-control")).toBe("no-store");
  return res.json();
};
const empty = { track: [], album: [], artist: [] };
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

it("keeps the album while polling, then places a general song-job fact under artist", async () => {
  await pg.exec(`insert into artist_vault_sources(id,artist_id,url,status,publication,origin,file_path)
    values(gen_random_uuid(),'${artist}','https://label.example/archive.pdf','approved','public','upload','private/path');
    insert into stories(artist_id,album_key,kind,headline,text,source_url,source_title)
      values('${artist}','highway to hell','album',repeat('h',135),repeat('t',439),
        'https://label.example/archive.pdf','Notes')`);
  const { jobId } = await queueStoriesGenerate(artist, target);
  const album = [{ kind: "album", headline: "h".repeat(135), text: "t".repeat(439) }];
  expect(await read()).toMatchObject({ generating: true, stories: { ...empty, album } });
  const fact = {
    kind: "artist" as const,
    headline: "Artist context",
    text: "A test fact from an interview.",
    sourceUrl: "https://label.example/interview",
    sourceTitle: "Interview",
    imageUrl: null,
    ctaLabel: null,
    ctaUrl: null,
  };
  expect(await saveStories(artist, jobId, [fact], target)).toBe(1);
  const context = [{ kind: "artist", headline: fact.headline }];
  expect(await read()).toMatchObject({
    generating: false,
    stories: { track: [], album, artist: context },
  });
  expect(await read(false)).toMatchObject({ generating: false, stories: context });
  await pg.exec("update artist_vault_sources set publication='private'");
  expect(await read()).toMatchObject({ stories: { ...empty, artist: context } });
  expect((await pg.query("select status from artist_research_jobs")).rows).toEqual([
    { status: "done" },
  ]);
});

it("returns empty arrays without requeueing a job that saved nothing", async () => {
  const { jobId } = await queueStoriesGenerate(artist, target);
  expect(await read()).toMatchObject({ generating: true, stories: empty });
  await saveStories(artist, jobId, null, target);
  expect(await read()).toMatchObject({ generating: false, stories: empty });
  expect(await read()).toMatchObject({ generating: false, stories: empty });
  expect((await pg.query("select status from artist_research_jobs")).rows).toEqual([
    { status: "done" },
  ]);
});
