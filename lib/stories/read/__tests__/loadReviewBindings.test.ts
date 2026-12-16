import { it, expect, vi } from "vitest";
import { renderSql } from "@/lib/db/__tests__/renderSql";
import { loadReviewBindings } from "../loadReviewBindings";
import { a, b } from "../../playback/__tests__/selectPlaybackFixture";
it("looks across historical editions, raw copies and both wordings of fact versions, including holds", async () => {
  const execute = vi.fn().mockResolvedValue([
    {
      id: b,
      url: "https://interview.example",
      body: "Text",
      origin: "edition",
      createdAt: "2026-12-08",
    },
  ]);
  expect(await loadReviewBindings({ execute }, [a], ["https://interview.example"])).toHaveLength(1);
  const query = renderSql(execute.mock.calls[0][0]).text;
  expect(query).toContain("candidates");
  expect(query).toContain("max(");
  for (const check of [
    "story_editions",
    "story_fact_versions",
    "compact,body",
    "draft,body",
    "s.text",
  ])
    expect(query).toContain(check);
  expect(query).not.toContain("display_cleared");
});
it("fails closed on incomplete review history", async () => {
  await expect(
    loadReviewBindings(
      { execute: vi.fn().mockResolvedValue([{}]) },
      [a],
      ["https://interview.example"],
    ),
  ).rejects.toThrow();
});
it("queries no history for unsourced support alone", async () => {
  const execute = vi.fn();
  expect(await loadReviewBindings({ execute }, [a], [])).toEqual([]);
  expect(execute).not.toHaveBeenCalled();
});
