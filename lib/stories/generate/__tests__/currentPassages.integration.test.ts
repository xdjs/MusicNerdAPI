import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { storyDiagnostics } from "../storyDiagnostics";
import { checkStoriesPhase } from "../checkStoriesPhase";
import { saveStories } from "../saveStories";
import { queueStoriesGenerate } from "../../queueStoriesGenerate";
import type { NewStory } from "../types";
import type { ArtistRow } from "@/lib/artists/types";
import type { ResearchJob } from "@/lib/research/types";

const db = vi.hoisted(() => ({ execute: vi.fn(), transaction: vi.fn() }));
const check = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db }));
vi.mock("../checkStorySupport", () => ({ checkStorySupport: check }));
const pg = new PGlite();
const artist = "10000000-0000-4000-8000-000000000001";
const sourceId = "20000000-0000-4000-8000-000000000001";
const url = "https://label.example/book.pdf";
const text = "Low first recorded a demo in an abandoned barn by a river.";
const draft = {
  kind: "artist",
  headline: "Low",
  text,
  citIndex: 1,
  recommendedArtist: null,
} as const;
const origin = {
  vault: { sourceId, revision: "" },
  start: 0,
  end: text.length,
  digest: "a".repeat(64),
};
const story: NewStory = {
  kind: "artist",
  headline: "Low",
  text,
  sourceTitle: "Book",
  sourceUrl: url,
  imageUrl: "https://image.example/cover.jpg",
  ctaUrl: null,
  ctaLabel: null,
  origin,
};
beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  const store = drizzle(pg);
  db.execute.mockImplementation(store.execute.bind(store));
  db.transaction.mockImplementation(store.transaction.bind(store));
  await pg.exec(`alter table artist_vault_sources add column created_at timestamptz default now();
 insert into artist_vault_sources(id,artist_id,url,extracted_text,status,publication)
 values ('${sourceId}','${artist}','${url}','${text}','approved','public')`);
  const q = await pg.query<{ rev: string }>(
    "select created_at::text||':'||md5(extracted_text)||':'||publication as rev from artist_vault_sources",
  );
  origin.vault.revision = q.rows[0].rev;
}, 30000);
afterAll(() => pg.close());

it("does not send a withdrawn passage to the checker on resume", async () => {
  const { jobId } = await queueStoriesGenerate(artist);
  await pg.exec("update artist_vault_sources set publication='private'");
  check.mockResolvedValue([]);
  await checkStoriesPhase({ id: jobId } as ResearchJob, { id: artist } as ArtistRow, {
    phase: "check",
    drafts: [draft],
    research: {
      artistName: "Low",
      lore: "",
      passageCount: 1,
      citations: [{ index: 1, text, url, title: "Book", image: null, origin, focus: "artist" }],
    },
  });
  expect(check).not.toHaveBeenCalled();
  const row = await pg.query(
    "select state->'storyDiagnostics'->'rejections'->0->>'reason' as reason from artist_research_jobs where id=$1",
    [jobId],
  );
  expect(row.rows[0]).toEqual({ reason: "source_changed" });
});

it("rechecks the exact source on insert, including a change during photo copying", async () => {
  const { jobId } = await queueStoriesGenerate(artist);
  await pg.exec("update artist_vault_sources set publication='public', extracted_text='Replaced'");
  const audit = storyDiagnostics([draft]);
  audit.photo(draft, story);
  expect(await saveStories(artist, jobId, [story], undefined, audit)).toBe(0);
  expect(audit.report.rejections[0]?.reason).toBe("source_changed");
  await pg.query("update artist_vault_sources set extracted_text=$1", [text]);
  const second = await queueStoriesGenerate(artist);
  expect(await saveStories(artist, second.jobId, [story])).toBe(1);
});
