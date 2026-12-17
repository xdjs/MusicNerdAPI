import { it, expect, vi, beforeAll } from "vitest";
import { artist, pg, model, job } from "./storyWorkerFixture";
import { artistStoryHistory } from "../artistStoryHistory";
import { readArtistStories } from "../../readArtistStories";
const search = vi.hoisted(() => vi.fn().mockResolvedValue([]));
vi.mock("@/lib/exa/searchExa", () => ({ searchExa: search }));
const url = "https://artist.example/anthology.pdf";
const evidence = Array.from(
  { length: 9 },
  (_, i) =>
    "Local recorded session " + i + " on a pier and kept the sound of the gulls flying overhead.",
);
beforeAll(async () => {
  await pg.exec(`
 alter table artist_vault_sources add column title text,add column content_type text,
   add column og_image text,add column created_at timestamptz default now();
 create table source_units(source_id uuid,artist_id uuid,source_kind text,source_revision text,
   locator text, text text,unit_index int);
 insert into artist_vault_sources(id,artist_id,url,extracted_text,title,og_image,status,publication,content_type)
 values(gen_random_uuid(),'${artist.id}','${url}','Document','Local','https://image.example/1','approved','public','application/pdf');
 insert into stories(artist_id,kind,headline,text,source_url,source_title)
 values('${artist.id}','artist','Earlier years','First school band','${url}','Book');
 `);
  for (const [i, text] of evidence.entries())
    await pg.query(
      `
  insert into source_units select id,artist_id,'vault',
  coalesce(updated_at,created_at)::text||':'||md5(extracted_text)||':'||publication,
  $1,$2,$3 from artist_vault_sources`,
      ["p." + i, text, i],
    );
});
it("uses fresh pages of a previously cited PDF, persists proof only for inserts and suppresses repeats", async () => {
  let selected = 0;
  model.mockImplementation(async ({ prompt }) => {
    const data = JSON.parse(prompt);
    if (data.passages) {
      selected++;
      expect(data.previous).toContain("Earlier years");
      return { output: { artist: data.passages.map((p: [number]) => p[0]), discovery: [] } };
    }
    if (data.passage) {
      const i = evidence.indexOf(data.passage);
      return {
        output: { headline: "Moment " + i, text: "Specific detail " + i, recommendedArtist: null },
      };
    }
    if (data.candidates)
      return { output: { keep: data.candidates.map((c: { id: number }) => c.id) } };
    return {
      output: {
        checks: data.map((item: { index: number; document: string }) => ({
          index: item.index,
          supported: true,
          excerpt: item.document,
        })),
      },
    };
  });
  const first = await job();
  await first.run();
  expect((await first.read()).state.drafts).toHaveLength(9);
  await first.run();
  expect(search).not.toHaveBeenCalled();
  const view = await readArtistStories(artist.id, { track: "New", album: "EP" }, "grouped");
  expect(view.stories.artist).toHaveLength(10);
  expect(JSON.stringify(view)).not.toMatch(/storyEvidence|digest|sourceId/);
  const known = await artistStoryHistory(artist.id);
  expect(known.filter(k => k.proof)).toHaveLength(9);
  const again = await job();
  await again.run();
  await again.run();
  expect(selected).toBe(1);
  expect(await artistStoryHistory(artist.id)).toHaveLength(10);
  await pg.exec("update artist_vault_sources set publication='private'");
  expect(await artistStoryHistory(artist.id)).toEqual([]);
});
