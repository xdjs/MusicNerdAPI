import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { storiesFinishedRecently } = await import("@/lib/stories/storiesFinishedRecently");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
beforeEach(() => execute.mockReset());

it("finds a stories job for the same title that finished in the last 10 minutes", async () => {
  execute.mockResolvedValueOnce([{ id: "j1" }]);
  expect(await storiesFinishedRecently(ARTIST, { track: "Bilongo", album: null })).toBe(true);
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toContain("status in ('done', 'failed')");
  expect(text).toContain("updated_at > now() - interval '10 minutes'");
  expect(text).toMatch(/coalesce\(state->'target', state->'research'->'target'\)->>'track'/);
  expect(params).toEqual([ARTIST, "stories_generate", "Bilongo", ""]);
});

it("is false when no such job finished, so a new one can start", async () => {
  execute.mockResolvedValueOnce([]);
  expect(await storiesFinishedRecently(ARTIST, { track: null, album: null })).toBe(false);
  const { params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(params).toEqual([ARTIST, "stories_generate", "", ""]);
});
