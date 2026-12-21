import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/artist/[id]/stories/request/route";

const local = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async (id: string) => ({ id }) }));
vi.mock("@/lib/auth/authenticateRequest", () => ({
  authenticateRequest: async () => ({ userId: "u1" }),
}));
// The song check asks music services: here "Song" is this artist's, by code or Spotify ID.
vi.mock("@/lib/stories/verifiedSongTitle", () => ({
  verifiedSongTitle: async (_artist: string, title: string) =>
    title.toLowerCase().startsWith("song") ? "Song" : null,
}));
const pg = new PGlite();
const id = "10000000-0000-4000-8000-000000000001";
const url = `http://localhost/api/artist/${id}/stories/request`;
const call = async (handler: typeof GET, request: Request) => {
  const res = await handler(request, { params: Promise.resolve({ id }) });
  return { code: res.status, ...(await res.json()) };
};
const post = (body?: object) =>
  call(POST, new Request(url, { method: "POST", body: body && JSON.stringify(body) }));
const get = (at = url) => call(GET, new Request(at));
const story = (kind: string, track: string | null, album: string | null) =>
  pg.query(
    `insert into stories (artist_id, kind, headline, text, source_url, source_title, track_key, album_key)
     values ($1, $2, $2 || ' story', $2 || ' body ' || coalesce($3, '') || coalesce($4, ''),
       'https://example.org/interview', 'Interview', $3, $4)`,
    [id, kind, track, album],
  );
const jobs = async () =>
  (await pg.query<{ n: number }>("select count(*)::int as n from artist_research_jobs")).rows[0].n;

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("./stories1759.sql", import.meta.url), "utf8"));
  const db = drizzle(pg);
  local.execute.mockImplementation(db.execute.bind(db));
  vi.spyOn(console, "info").mockImplementation(() => {});
}, 30000);
beforeEach(async () => {
  await pg.exec("delete from artist_research_jobs; delete from stories");
  delete process.env.STORIES_DAILY_RESEARCH_MAX;
});
afterAll(async () => {
  await pg.close();
});

it("starts research once, rejoins it, then serves the stories it saved", async () => {
  expect(await get()).toMatchObject({ code: 200, state: "not_started" });
  expect(await jobs()).toBe(0);
  const first = await post();
  expect(first).toMatchObject({ code: 202, state: "researching", statusUrl: url });
  expect(await post()).toMatchObject({ code: 202, state: "researching", jobId: first.jobId });
  expect(await get()).toMatchObject({ code: 200, state: "researching", jobId: first.jobId });
  expect(await jobs()).toBe(1);
  await pg.exec(`update artist_research_jobs set status = 'done';
    insert into stories (artist_id, kind, headline, text, source_url, source_title)
    values ('${id}', 'artist', 'Headline', 'Body', 'https://example.org/interview', 'Interview')`);
  for (const read of [await get(), await post()]) {
    expect(read).toMatchObject({ code: 200, state: "ready", generating: false });
    expect(read.stories.artist).toHaveLength(1);
    expect(read.stories.artist[0]).toMatchObject({ headline: "Headline", text: "Body" });
  }
  expect(await jobs()).toBe(1);
});

it("says none after research found nothing, and buys no new run for 30 days", async () => {
  const { jobId } = await post();
  await pg.exec(`update artist_research_jobs set status = 'done',
    state = '{"phase":"check","research":{"artistName":"A","lore":"","citations":[],"passageCount":0}}'`);
  expect(await get()).toEqual({ code: 200, status: "ok", artistId: id, state: "none", jobId });
  expect(await post()).toEqual({ code: 200, status: "ok", artistId: id, state: "none", jobId });
  expect(await jobs()).toBe(1);
  await pg.exec("update artist_research_jobs set created_at = now() - interval '31 days'");
  const again = await post();
  expect(again).toMatchObject({ code: 202, state: "researching" });
  expect(again.jobId).not.toBe(jobId);
});

it("says failed for a day, then researches again", async () => {
  const { jobId } = await post();
  await pg.exec("update artist_research_jobs set status = 'failed', last_error = 'boom'");
  const failed = { code: 200, status: "ok", artistId: id, state: "failed", jobId };
  expect(await get()).toEqual(failed);
  expect(await post()).toEqual(failed);
  await pg.exec("update artist_research_jobs set updated_at = now() - interval '25 hours'");
  expect(await post()).toMatchObject({ code: 202, state: "researching" });
});

it("does not let a finished track or song job answer for the artist", async () => {
  await pg.exec(`insert into artist_research_jobs (artist_id, kind, status, state) values
    ('${id}', 'stories_generate', 'done', '{"target":{"track":"Song","album":null}}'),
    ('${id}', 'stories_generate', 'done',
     '{"phase":"check","research":{"target":{"track":"Song","album":null},"passageCount":0}}')`);
  expect(await get()).toMatchObject({ state: "not_started" });
  expect(await post()).toMatchObject({ code: 202, state: "researching" });
});

it("429s at the daily cap, but still rejoins a live job and serves results", async () => {
  process.env.STORIES_DAILY_RESEARCH_MAX = "1";
  await pg.exec(`insert into artist_research_jobs (artist_id, kind, status)
    values ('10000000-0000-4000-8000-000000000002', 'stories_generate', 'done')`);
  expect(await post()).toEqual({
    code: 429,
    status: "error",
    error: "Story research has reached today's limit",
  });
  expect(await jobs()).toBe(1);
  await pg.exec(
    `insert into artist_research_jobs (artist_id, kind) values ('${id}', 'stories_generate')`,
  );
  expect(await post()).toMatchObject({ code: 202, state: "researching" });
});

const ISRC = "USABC2600001";

it("researches an album once, keeps the artist's stories beside it, then serves the album's", async () => {
  await story("artist", null, null);
  expect(await post()).toMatchObject({ code: 200, state: "ready" });
  const first = await post({ album: "The Record" });
  expect(first).toMatchObject({ code: 202, state: "researching" });
  expect(first).not.toHaveProperty("generating");
  expect(first.stories).toMatchObject({ album: [], artist: [{ headline: "artist story" }] });
  expect(first.statusUrl).toBe(`${url}?album=The+Record`);
  expect(await post({ album: "the  record" })).toMatchObject({ code: 202, jobId: first.jobId });
  expect(await get(first.statusUrl)).toMatchObject({ state: "researching", jobId: first.jobId });
  await pg.exec("update artist_research_jobs set status = 'done'");
  await story("album", null, "the record");
  for (const read of [await get(first.statusUrl), await post({ album: "The Record" })]) {
    expect(read).toMatchObject({ code: 200, state: "ready", generating: false });
    expect(read.stories.album).toMatchObject([{ headline: "album story" }]);
    expect(read.stories.artist).toMatchObject([{ headline: "artist story" }]);
  }
  expect(await jobs()).toBe(1);
});

it("keeps each album's and song's cool-off apart from the artist's and each other's", async () => {
  const album = await post({ album: "The Record" });
  await pg.exec("update artist_research_jobs set status = 'done'");
  expect(await post({ album: "The Record" })).toMatchObject({ state: "none", jobId: album.jobId });
  expect(await get(album.statusUrl)).toMatchObject({ state: "none", jobId: album.jobId });
  // The album found nothing: the artist, another album and a song are still unresearched.
  expect(await get()).toMatchObject({ state: "not_started" });
  expect(await get(`${url}?album=Other`)).toMatchObject({ state: "not_started" });
  expect(await get(`${url}?track=Song`)).toMatchObject({ state: "not_started" });
  const song = await post({ track: "Song (feat. Guest)", album: "The Record", isrc: ISRC });
  expect(song).toMatchObject({ code: 202, state: "researching" });
  expect(song.jobId).not.toBe(album.jobId);
  expect(song.statusUrl).toBe(`${url}?track=Song&album=The+Record`);
  const queued = await pg.query<{ state: unknown }>(
    "select state from artist_research_jobs where id = $1",
    [song.jobId],
  );
  expect(queued.rows[0].state).toEqual({ target: { track: "Song", album: null }, about: "song" });
  await pg.exec("update artist_research_jobs set status = 'failed' where status = 'pending'");
  const failed = { state: "failed", jobId: song.jobId };
  expect(await post({ track: "song", song: "4uLU6hMCjMI75M1A2tKUQC" })).toMatchObject(failed);
  expect(await get(song.statusUrl)).toMatchObject(failed);
  expect(await post({ album: "The Record" })).toMatchObject({ state: "none", jobId: album.jobId });
  expect(await jobs()).toBe(2);
  await pg.exec("update artist_research_jobs set updated_at = now() - interval '25 hours'");
  expect(await post({ track: "Song", isrc: ISRC })).toMatchObject({ code: 202 });
  expect(await jobs()).toBe(3);
});

it("serves a song's stories first, with its album's and the artist's after", async () => {
  await story("track", "song", null);
  await story("album", null, "the record");
  await story("artist", null, null);
  const read = await post({ track: "Song", album: "The Record", isrc: ISRC });
  expect(read).toMatchObject({ code: 200, state: "ready" });
  expect(Object.keys(read.stories)).toEqual(["track", "album", "artist"]);
  expect(read.stories).toMatchObject({
    track: [{ headline: "track story" }],
    album: [{ headline: "album story" }],
    artist: [{ headline: "artist story" }],
  });
  expect(await jobs()).toBe(0);
});

it("starts nothing for a title sent alone or a song that is not the artist's", async () => {
  expect(await post({ track: "Song" })).toMatchObject({ code: 400 });
  expect(await post({ track: "Someone Else's", isrc: ISRC })).toMatchObject({ code: 400 });
  expect(await jobs()).toBe(0);
});
