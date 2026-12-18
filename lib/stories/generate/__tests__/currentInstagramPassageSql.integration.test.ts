import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { artistInstagramSources } from "../artistInstagramSources";
import { artistPassages } from "../artistPassages";
import { checkStoriesPhase } from "../checkStoriesPhase";
import { currentPassages } from "../currentPassages";
import { saveStories } from "../saveStories";
import { storyDiagnostics } from "../storyDiagnostics";
import { queueStoriesGenerate } from "../../queueStoriesGenerate";
import {
  insertPost,
  instagramPost,
  nova,
  otherNova,
  retractions,
} from "../../__tests__/instagramPostFixture";
import type { ArtistPassage, NewStory } from "../types";
import type { ArtistRow } from "@/lib/artists/types";
import type { ResearchJob } from "@/lib/research/types";

const db = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
const check = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db }));
vi.mock("../checkStorySupport", () => ({ checkStorySupport: check }));
const pg = new PGlite();
const caption =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const draft = {
  kind: "artist" as const,
  headline: "Nova wrote a song in a kitchen",
  text: "The intro uses an old piano.",
  citIndex: 1,
  recommendedArtist: null,
};
let page: ArtistPassage;
const story = (): NewStory => ({
  kind: "artist",
  headline: draft.headline,
  text: draft.text,
  sourceTitle: page.title,
  sourceUrl: page.url,
  imageUrl: "https://image.example/artist.jpg",
  ctaUrl: null,
  ctaLabel: null,
  origin: page.origin,
});

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  const store = drizzle(pg);
  db.execute.mockImplementation(store.execute.bind(store));
  db.transaction.mockImplementation(store.transaction.bind(store));
}, 30000);
beforeEach(async () => {
  vi.clearAllMocks();
  await pg.exec("truncate artist_social_posts, artists, stories, artist_research_jobs");
  await pg.query("insert into artists values($1,$2,$3),($4,$5,$6)", [
    nova.id,
    nova.name,
    nova.handle,
    otherNova.id,
    otherNova.name,
    otherNova.handle,
  ]);
  await pg.query(insertPost, instagramPost("1001", caption));
  [page] = artistPassages(nova.name, await artistInstagramSources(nova.id));
});
afterAll(() => pg.close());

it("accepts the caption while the post is still the artist's own public post", async () => {
  expect(await currentPassages(nova.id, [page])).toEqual([page]);
  const { jobId } = await queueStoriesGenerate(nova.id);
  expect(await saveStories(nova.id, jobId, [story()])).toBe(1);
});

it.each(retractions)("stops before the checker and at save when %s", async (_, change) => {
  await pg.exec(change);
  expect(await currentPassages(nova.id, [page])).toEqual([]);
  const { jobId } = await queueStoriesGenerate(nova.id);
  const audit = storyDiagnostics([draft]);
  const checked = story();
  audit.photo(draft, checked);
  expect(await saveStories(nova.id, jobId, [checked], undefined, audit)).toBe(0);
  expect(audit.report.rejections[0]?.reason).toBe("source_changed");
  expect((await pg.query("select 1 from stories")).rows).toHaveLength(0);
});

it("does not send a withdrawn caption to the checker on resume", async () => {
  const { jobId } = await queueStoriesGenerate(nova.id);
  await pg.exec(retractions[0][1]);
  await checkStoriesPhase({ id: jobId } as ResearchJob, { id: nova.id } as ArtistRow, {
    phase: "check",
    drafts: [draft],
    research: { artistName: nova.name, lore: "", passageCount: 1, citations: [page] },
  });
  expect(check).not.toHaveBeenCalled();
  const row = await pg.query(
    "select state->'storyDiagnostics'->'rejections'->0->>'reason' as reason from artist_research_jobs where id=$1",
    [jobId],
  );
  expect(row.rows[0]).toEqual({ reason: "source_changed" });
});

it("rejects an origin that names another post, handle, date or caption revision", async () => {
  const instagram = page.origin.instagram!;
  for (const forged of [
    { postId: "9999" },
    { handle: otherNova.handle },
    { postedAt: "2020-01-01T00:00:00.000000Z" },
    { revision: "f".repeat(64) },
  ]) {
    const origin = { ...page.origin, instagram: { ...instagram, ...forged } };
    expect(await currentPassages(nova.id, [{ ...page, origin }])).toEqual([]);
  }
  expect(await currentPassages(nova.id, [{ ...page, url: page.url + "?x=1" }])).toEqual([]);
});

it("will not let an Instagram link through without its caption origin", async () => {
  const { instagram: _, ...bare } = page.origin;
  await pg.exec(retractions[0][1]);
  expect(await currentPassages(nova.id, [{ ...page, origin: bare }])).toEqual([]);
});

it("cannot be claimed by another artist with the same name", async () => {
  expect(await currentPassages(otherNova.id, [page])).toEqual([]);
  const { jobId } = await queueStoriesGenerate(otherNova.id);
  expect(await saveStories(otherNova.id, jobId, [story()])).toBe(0);
});
