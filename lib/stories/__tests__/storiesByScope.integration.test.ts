import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { GET } from "@/app/api/artist/[id]/stories/route";

const local = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async (id: string) => ({ id }) }));
vi.mock("@/lib/stories/postArtistStoriesHandler", () => ({ postArtistStoriesHandler: vi.fn() }));
const pg = new PGlite();
const id = "10000000-0000-4000-8000-000000000001";
const other = "10000000-0000-4000-8000-000000000002";
const query = "track=Song&album=The+++Record";
const get = async (params: string) => {
  const request = new Request(`http://localhost/api/artist/${id}/stories?${params}`);
  const res = await GET(request, { params: Promise.resolve({ id }) });
  expect(res.status).toBe(200);
  return res.json();
};
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  local.transaction.mockImplementation(db.transaction.bind(db));
  await pg.exec(`insert into stories
  (artist_id,track_key,album_key,kind,headline,text,source_url,source_title)
  select a::uuid,t,r,k,b,b,'https://example.org/interview','Interview' from (values
    ('${id}','song','the record','artist','General'),
    ('${id}','song','the record','discovery','Collaborator'),
    ('${id}','song','wrong edition','track','Other release'),
    ('${id}','another song','the record','track','Other song'),
    ('${id}',null,'the record','album','Album detail'),
    ('${id}',null,null,'artist','General'),
    ('${other}','song','the record','track','Different artist')
  ) as items(a,t,r,k,b)`);
}, 30000);
afterAll(async () => {
  await pg.close();
});
it("prefers the album to an artist-only song packet, with no other release, artist or song", async () => {
  const result = await get(query + "&groupBy=scope");
  expect(result).toMatchObject({
    artistId: id,
    generating: false,
    stories: {
      track: [],
      album: [{ text: "Album detail" }],
      artist: [{ text: "General" }, { kind: "discovery", text: "Collaborator" }],
    },
  });
  expect(JSON.stringify(result)).not.toMatch(/track_key|album_key|Other release|Different artist/);
});
it("reads a matching track and all fallbacks and leaves old clients on a list", async () => {
  await pg.query(
    `insert into stories
  (artist_id,track_key,album_key,kind,headline,text,source_url,source_title)
  values($1,'song','the record','track','Song','The single','https://example.org/song','Article')`,
    [id],
  );
  const result = await get(query + "&groupBy=scope");
  expect(result.stories).toMatchObject({
    track: [{ text: "The single" }],
    album: [{ text: "Album detail" }],
    artist: [{ kind: "artist" }, { kind: "discovery" }],
  });
  expect(Array.isArray((await get(query)).stories)).toBe(true);
  const seen = result.stories.track[0].id;
  const limited = await get(query + "&groupBy=scope&limit=1&seen=" + seen);
  expect(limited.stories).toMatchObject({
    track: [],
    album: [{ kind: "album" }],
    artist: [{ kind: "artist" }],
  });
  for (const control of ["format=compact", "requireImage=true"])
    expect((await get(query + "&groupBy=scope&" + control)).stories).toEqual({
      track: [],
      album: [],
      artist: [],
    });
});
it("never guesses a missing level and starts no jobs", async () => {
  expect((await get("album=The+record&groupBy=scope")).stories).toMatchObject({
    track: [],
    album: [{ text: "Album detail" }],
    artist: [{ text: "General" }],
  });
  expect((await get("groupBy=scope")).stories).toMatchObject({
    track: [],
    album: [],
    artist: [{ text: "General" }],
  });
  expect((await pg.query("select * from artist_research_jobs")).rows).toEqual([]);
});

it("honors a private decision on fresh grouped reads of every requested level", async () => {
  await pg.query(
    "insert into artist_vault_sources(artist_id,url,publication,status) values($1,'https://example.org/interview','private','approved')",
    [id],
  );
  const result = await get(query + "&groupBy=scope");
  expect(result.stories).toMatchObject({ track: [{ text: "The single" }], album: [], artist: [] });
  expect(JSON.stringify(result)).not.toContain("General");
});
it("keeps artist-only fallback when neither track nor album qualifies", async () => {
  await pg.query(
    "insert into stories(artist_id,kind,headline,text,source_url,source_title) values($1,'artist','Artist','An artist detail','https://example.org/bio','Bio')",
    [id],
  );
  for (const params of ["track=Unknown", "track=Unknown&album=Unmatched"]) {
    expect((await get(params + "&groupBy=scope")).stories).toMatchObject({
      track: [],
      album: [],
      artist: [{ kind: "artist", text: "An artist detail" }],
    });
    expect((await get(params)).stories).toMatchObject([
      { kind: "artist", text: "An artist detail" },
    ]);
  }
});
