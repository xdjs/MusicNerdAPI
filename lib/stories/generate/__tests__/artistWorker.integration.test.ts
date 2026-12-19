import { beforeAll, expect, it, vi } from "vitest";
import { artist, model, job, pg } from "./storyWorkerFixture";
import { readArtistStories } from "../../readArtistStories";
import { queueStoriesGenerate } from "../../queueStoriesGenerate";
import { storiesJobStateSchema } from "../schemas";

const search = vi.hoisted(() => vi.fn());
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: search }));
const proof =
  "Local recorded their first song in the bakery. A tray of spoons supplied the percussion.";
const link = "https://example.org/interview";
const requests = { track: null, album: null };
beforeAll(async () => {
  await pg.exec(`
 alter table artist_vault_sources add column title text,add column content_type text,
   add column og_image text,add column created_at timestamptz default now();
 create table source_units(source_id uuid,artist_id uuid,source_kind text,source_revision text,
   locator text, text text,unit_index int);
 insert into artist_vault_sources(id,artist_id,url,extracted_text,title,og_image,status,publication)
 values (gen_random_uuid(),'${artist.id}','${link}',repeat('Ticket office. ',900)||'${proof}',
   'Local','https://example.org/photo','approved','public');
 `);
});
it("shows a late verified passage as soon as it is written, finishes the job, then declines its repeat", async () => {
  search.mockResolvedValue([]);
  const { run, read } = await job();
  expect((await queueStoriesGenerate(artist.id)).alreadyRunning).toBe(true);
  expect((await readArtistStories(artist.id, requests)).generating).toBe(true);
  model.mockImplementationOnce(({ prompt }) => {
    const p = JSON.parse(prompt).passages.find((item: string[]) => item.at(-1)?.includes(proof));
    return { output: { artist: [p[0]], discovery: [] } };
  });
  model.mockResolvedValueOnce({
    output: {
      headline: "Local recorded in a bakery",
      text: "A tray of spoons supplied the percussion.",
      recommendedArtist: null,
    },
  });
  model.mockResolvedValueOnce({
    output: { checks: [{ index: 0, supported: true, excerpt: proof }] },
  });
  expect((await run()).done).toBe(false);
  const state = storiesJobStateSchema.parse((await read()).state);
  expect(state.research.citations[0].origin?.start).toBeGreaterThan(10000);
  expect(state.research.citations[0].url).toBe(link);
  expect(state.drafts.map(d => d.told)).toEqual([true]);
  const early = await readArtistStories(artist.id, requests);
  expect(early.stories).toHaveLength(1);
  expect(early.generating).toBe(true);
  expect((await run()).done).toBe(true);
  const feed = await readArtistStories(artist.id, requests);
  expect(feed.stories).toEqual(early.stories);
  expect(feed.generating).toBe(false);
  expect(JSON.stringify(feed)).not.toMatch(/diagnostic|revision|sourceId|digest|Ticket office/i);
  expect(search).toHaveBeenCalledTimes(1);
  const repeat = await job();
  await repeat.run();
  await repeat.run();
  expect((await readArtistStories(artist.id, requests)).stories).toEqual(feed.stories);
  expect(model).toHaveBeenCalledTimes(3);
  expect(search).toHaveBeenCalledTimes(2);
});
