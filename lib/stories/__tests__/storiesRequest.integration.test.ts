import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/artist/[id]/stories/request/route";

const local = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db: local }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: async (id: string) => ({ id }) }));
// A request with `x-api-key` is signed in; one without is not.
vi.mock("@/lib/auth/authenticateRequest", async () => {
  const { NextResponse } = await import("next/server");
  return {
    authenticateRequest: async (request: Request) =>
      request.headers.get("x-api-key")
        ? { userId: "u1" }
        : NextResponse.json({ status: "error", error: "Not signed in" }, { status: 401 }),
  };
});
// Who is on the song is read from music services: here whoever `credited` holds.
const credited = vi.hoisted(() => ({ artists: [] as { id: string; name: string }[] }));
vi.mock("@/lib/stories/creditedOnSong", () => ({ creditedOnSong: async () => credited.artists }));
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
const key = { "x-api-key": "test" };
const post = (body?: object) =>
  call(
    POST,
    new Request(url, { method: "POST", headers: key, body: body && JSON.stringify(body) }),
  );
const get = (at = url, headers: Record<string, string> = key) =>
  call(GET, new Request(at, { headers }));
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
  await pg.exec("delete from artist_research_jobs; delete from story_artists; delete from stories");
  credited.artists = [];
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

it("serves a song asked for alone with its album's stories and none of the artist's", async () => {
  await story("track", "song", null);
  await story("album", null, "the record");
  await story("artist", null, null);
  await story("discovery", null, null);
  const read = await post({ track: "Song", album: "The Record", isrc: ISRC });
  expect(read).toMatchObject({ code: 200, state: "ready", credits: [] });
  expect(Object.keys(read.stories)).toEqual(["track", "album", "artist"]);
  expect(read.stories).toMatchObject({
    track: [{ headline: "track story" }],
    album: [{ headline: "album story" }],
  });
  expect(read.stories.artist).toEqual([]);
  expect(read).not.toHaveProperty("parts");
  expect(await jobs()).toBe(0);
});

it("starts nothing for a title sent alone or a song that is not the artist's", async () => {
  expect(await post({ track: "Song" })).toMatchObject({ code: 400 });
  expect(await post({ track: "Someone Else's", isrc: ISRC })).toMatchObject({ code: 400 });
  expect(await jobs()).toBe(0);
});

const then = { track: "Song (feat. Guest)", isrc: ISRC, then: "artist" };
const finish = (jobId: string, status = "done") =>
  pg.query("update artist_research_jobs set status = $2 where id = $1", [jobId, status]);
const jobState = async (jobId: string) =>
  (
    await pg.query<{ state: unknown }>("select state from artist_research_jobs where id = $1", [
      jobId,
    ])
  ).rows[0].state;

it("researches the song, then the artist, one job at a time, and says which is which", async () => {
  const first = await post(then);
  expect(first).toMatchObject({
    code: 202,
    state: "researching",
    parts: { song: { state: "researching" }, artist: { state: "waiting" } },
    stories: { track: [], album: [], artist: [] },
    credits: [],
    statusUrl: `${url}?track=Song&isrc=${ISRC}&then=artist`,
  });
  const songJob = first.parts.song.jobId;
  expect(await jobState(songJob)).toEqual({
    target: { track: "Song", album: null },
    about: "song",
  });
  // Repeats and polls rejoin the song's job and start nothing.
  expect(await post(then)).toMatchObject({ code: 202, parts: first.parts });
  expect(await get(first.statusUrl)).toMatchObject({ code: 200, parts: first.parts });
  expect(await jobs()).toBe(1);

  // The song finds nothing reliable. A poll with no key is refused and starts nothing.
  await finish(songJob);
  const settled = { song: { state: "none", jobId: songJob } };
  expect(await get(first.statusUrl, {})).toMatchObject({ code: 401 });
  expect(await jobs()).toBe(1);
  // The caller's own poll starts the artist's turn.
  const second = await get(first.statusUrl);
  expect(second).toMatchObject({
    code: 200,
    state: "researching",
    parts: { song: settled.song, artist: { state: "researching" } },
    statusUrl: first.statusUrl,
  });
  const artistJob = second.parts.artist.jobId;
  expect(artistJob).not.toBe(songJob);
  expect(await jobState(artistJob)).toEqual({});
  expect(await post(then)).toMatchObject({ code: 202, parts: second.parts });
  expect(await jobs()).toBe(2);

  // The artist's run saves stories, a discovery story among them.
  await finish(artistJob);
  await story("artist", null, null);
  await story("discovery", null, null);
  for (const read of [await get(first.statusUrl), await post(then)]) {
    expect(read).toMatchObject({
      code: 200,
      state: "ready",
      parts: { song: settled.song, artist: { state: "ready" } },
    });
    expect(read).not.toHaveProperty("statusUrl");
    expect(read.stories.track).toEqual([]);
    expect(read.stories.artist.map((s: { kind: string }) => s.kind).sort()).toEqual([
      "artist",
      "discovery",
    ]);
  }
  expect(await jobs()).toBe(2);
});

it("returns a mode-3 read exactly as the stories read lists it", async () => {
  await story("track", "song", null);
  await story("artist", null, null);
  await story("discovery", null, null);
  const { GET: read } = await import("@/app/api/artist/[id]/stories/route");
  const plain = await call(
    read,
    new Request(`http://localhost/api/artist/${id}/stories?track=Song`),
  );
  const both = await post(then);
  expect(both).toMatchObject({ code: 200, state: "ready" });
  expect(both.stories).toEqual(plain.stories);
  expect(both.stories.track).toHaveLength(1);
  expect(both.stories.artist).toHaveLength(2);
  expect(await jobs()).toBe(0);
});

it("researches only the artist when the song already has stories", async () => {
  await story("track", "song", null);
  const read = await post(then);
  expect(read).toMatchObject({
    code: 202,
    state: "researching",
    parts: { song: { state: "ready" }, artist: { state: "researching" } },
    stories: { track: [{ headline: "track story" }] },
  });
  expect(await jobState(read.parts.artist.jobId)).toEqual({});
});

it("carries on to the artist when the song cannot be confirmed", async () => {
  const read = await post({ track: "Someone Else's", isrc: ISRC, then: "artist" });
  expect(read).toMatchObject({
    code: 202,
    state: "researching",
    parts: { song: { state: "unconfirmed" }, artist: { state: "researching" } },
    statusUrl: url,
  });
  expect(read).not.toHaveProperty("credits");
  expect(await jobs()).toBe(1);
  expect(await get(read.statusUrl)).toMatchObject({
    state: "researching",
    jobId: read.parts.artist.jobId,
  });
});

it("names the song's other artists, links what they share, and gives the artist's job the credit", async () => {
  const other = "10000000-0000-4000-8000-000000000002";
  const third = "10000000-0000-4000-8000-000000000003";
  await pg.exec(`delete from artists;
    insert into artists (id, name) values ('${id}', 'Kygo'), ('${other}', 'Ava Max'), ('${third}', 'Prince');
    insert into stories (artist_id, kind, headline, text, source_url, source_title) values
      ('${third}', 'artist', 'Prince met Kygo', 'Not on this song.', 'https://example.org/p', 'Interview')`);
  credited.artists = [
    { id, name: "Kygo" },
    { id: other, name: "Ava Max" },
  ];
  // With nothing shared yet, the artist's job carries the credit, so linking follows its save.
  const first = await post(then);
  expect(first.credits).toEqual([{ id: other, name: "Ava Max" }]);
  await finish(first.parts.song.jobId);
  const second = await post(then);
  expect(second).toMatchObject({ code: 202, parts: { artist: { state: "researching" } } });
  expect(await jobState(second.parts.artist.jobId)).toEqual({ credits: [other] });
  // Nobody else is researched from this call.
  expect(await jobs()).toBe(2);
  // A story the other artist owns that names this one becomes this artist's too.
  await pg.exec(`insert into stories (artist_id, kind, headline, text, source_url, source_title) values
    ('${other}', 'artist', 'Ava Max wrote it with Kygo', 'In a day.', 'https://example.org/a', 'Interview')`);
  const linked = await post(then);
  expect(linked.stories.artist).toMatchObject([
    { headline: "Ava Max wrote it with Kygo", linked: true },
  ]);
  expect(linked.parts.artist).toEqual({ state: "ready" });
});

it("at the cap returns the song's stories and leaves the artist for another day", async () => {
  process.env.STORIES_DAILY_RESEARCH_MAX = "1";
  await pg.exec(`insert into artist_research_jobs (artist_id, kind, status)
    values ('10000000-0000-4000-8000-000000000002', 'stories_generate', 'done')`);
  expect(await post(then)).toMatchObject({ code: 429 });
  await story("track", "song", null);
  expect(await post(then)).toMatchObject({
    code: 200,
    state: "ready",
    parts: { song: { state: "ready" }, artist: { state: "not_started" } },
  });
  expect(await jobs()).toBe(1);
});
