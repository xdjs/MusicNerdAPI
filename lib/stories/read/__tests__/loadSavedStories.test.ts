import { it, expect, vi } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { loadSavedStories } from "../loadSavedStories";
import { a, b } from "../../playback/__tests__/selectPlaybackFixture";
const row = {
  id: b,
  kind: "support",
  headline: "Live",
  text: "A concert",
  source_url: null,
  source_title: null,
  image_url: null,
  cta_label: "Tickets",
  cta_url: "https://label.example/tour",
  created_at: "2026-10-10T00:00:00Z",
};
const target = { track: null, album: null };
it("retains support but excludes managed IDs before all validation, including malformed fact packets", async () => {
  const execute = vi.fn().mockResolvedValue([{ ...row, kind: "private" }, row]);
  const saved = await loadSavedStories({ execute }, a, target, true);
  expect(saved).toMatchObject([
    { card: { kind: "support", cta: { label: "Tickets" }, source: null } },
  ]);
  const sql = renderSql(execute.mock.calls[0][0]).text;
  expect(sql).toContain("story_editions");
  expect(sql).toContain("story_fact_versions");
  expect(sql).toContain("v.publication");
  expect(sql).toContain("v.status='approved'");
  expect(sql).toContain("artist_social_posts");
});
it("does not reference pending tables on a baseline installation", async () => {
  const execute = vi.fn().mockResolvedValue([]);
  await loadSavedStories({ execute }, a, target, false);
  const sql = renderSql(execute.mock.calls[0][0]).text;
  expect(sql).not.toContain("story_editions");
  expect(sql).not.toContain("story_fact_versions");
  expect(sql).toContain("artist_vault_sources");
});
