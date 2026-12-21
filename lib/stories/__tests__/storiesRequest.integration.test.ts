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
const pg = new PGlite();
const id = "10000000-0000-4000-8000-000000000001";
const url = `http://localhost/api/artist/${id}/stories/request`;
const call = async (handler: typeof GET, method: string) => {
  const res = await handler(new Request(url, { method }), { params: Promise.resolve({ id }) });
  return { code: res.status, ...(await res.json()) };
};
const post = () => call(POST, "POST");
const get = () => call(GET, "GET");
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
