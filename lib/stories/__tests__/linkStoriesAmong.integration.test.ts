import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { GET } from "@/app/api/artist/[id]/stories/route";
import { artistStoryHistory } from "@/lib/stories/generate/artistStoryHistory";
import { linkStoriesAmong } from "@/lib/stories/linkStoriesAmong";

const local = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async (id: string) => ({ id }) }));
vi.mock("@/lib/stories/postArtistStoriesHandler", () => ({ postArtistStoriesHandler: vi.fn() }));
const pg = new PGlite();
const kygo = "10000000-0000-4000-8000-000000000001";
const ava = "10000000-0000-4000-8000-000000000002";
const prince = "10000000-0000-4000-8000-000000000003";
const feed = async (id: string, params = "") => {
  const request = new Request(`http://localhost/api/artist/${id}/stories${params}`);
  const res = await GET(request, { params: Promise.resolve({ id }) });
  return (await res.json()).stories.artist.map((story: { headline: string }) => story.headline);
};
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  await pg.exec(`create table if not exists artists(id uuid primary key, name text);
  insert into artists(id, name) values
    ('${kygo}','Kygo'), ('${ava}','Ava Max'), ('${prince}','Prince');
  insert into stories
  (artist_id,track_key,album_key,kind,headline,text,source_url,source_title)
  select a::uuid,t,null,k,h,b,'https://example.org/'||h,'Interview' from (values
    ('${kygo}',null,'artist','Kygo wrote it with Ava Max in a day','They met at a festival.'),
    ('${kygo}',null,'artist','Kygo learned piano at six','A solo story.'),
    ('${kygo}',null,'discovery','Kygo called a singer','It was Ava  Max on the phone.'),
    ('${kygo}',null,'artist','Kygo saw the future','He would max out the faders. AVA MAX was not there.'),
    ('${kygo}','song','track','Kygo and Ava Max cut the song live','A track story stays with its owner.'),
    ('${ava}',null,'artist','Ava Max cut her own hair','A solo story.'),
    ('${ava}',null,'artist','Ava Max met Princess Nokia','Not the other artist.')
  ) as items(a,t,k,h,b)`);
}, 30000);
afterAll(async () => {
  await pg.close();
});

it("links a story to another credited artist it names, in both directions and only once", async () => {
  expect((await feed(ava)).sort()).toEqual([
    "Ava Max cut her own hair",
    "Ava Max met Princess Nokia",
  ]);
  expect(await linkStoriesAmong([kygo, ava, prince])).toBe(2);
  expect((await feed(ava)).sort()).toEqual([
    "Ava Max cut her own hair",
    "Ava Max met Princess Nokia",
    "Kygo called a singer",
    "Kygo wrote it with Ava Max in a day",
  ]);
  // The linked ones are marked, so they never count as Ava Max's own coverage.
  const res = await GET(new Request(`http://localhost/api/artist/${ava}/stories`), {
    params: Promise.resolve({ id: ava }),
  });
  const marked = (await res.json()).stories.artist as { headline: string; linked?: true }[];
  expect(
    marked
      .filter(story => story.linked)
      .map(story => story.headline)
      .sort(),
  ).toEqual(["Kygo called a singer", "Kygo wrote it with Ava Max in a day"]);
  expect(marked.filter(story => !story.linked)).toHaveLength(2);
  // Kygo's own feed is unchanged: nothing Ava Max owns names him.
  // A name in other capitals, or as an ordinary word, is not the artist.
  expect((await feed(kygo)).sort()).toEqual([
    "Kygo called a singer",
    "Kygo learned piano at six",
    "Kygo saw the future",
    "Kygo wrote it with Ava Max in a day",
  ]);
  expect(await feed(ava)).not.toContain("Kygo saw the future");
  // "Princess Nokia" never names Prince, and nobody named Prince, so he has nothing.
  expect(await feed(prince)).toEqual([]);
  expect(await linkStoriesAmong([kygo, ava, prince])).toBe(0);
  const { rows } = await pg.query(`select count(*)::int as n from story_artists`);
  expect(rows).toEqual([{ n: 2 }]);
});

it("keeps a linked story's track level with its owner and counts it as told for the other artist", async () => {
  expect(await feed(ava, "?track=Song")).not.toContain("Kygo and Ava Max cut the song live");
  const history = await artistStoryHistory(ava);
  expect(
    history
      .filter(story => story.linked)
      .map(story => story.headline)
      .sort(),
  ).toEqual(["Kygo called a singer", "Kygo wrote it with Ava Max in a day"]);
  expect(history.filter(story => !story.linked)).toHaveLength(2);
});

it("hides a linked story from the second artist when they have withheld its source page", async () => {
  await pg.exec(`insert into artist_vault_sources(artist_id, url, publication, status, updated_at)
    values ('${ava}', 'https://example.org/Kygo called a singer', 'private', 'approved', '2001-01-01')`);
  expect(await feed(ava)).not.toContain("Kygo called a singer");
  expect(await feed(ava)).toContain("Kygo wrote it with Ava Max in a day");
  // The owner's own feed is not theirs to veto.
  expect(await feed(kygo)).toContain("Kygo called a singer");
});

it("needs two known artists", async () => {
  expect(await linkStoriesAmong([kygo])).toBe(0);
  expect(await linkStoriesAmong([kygo, "10000000-0000-4000-8000-0000000000ff"])).toBe(0);
});
