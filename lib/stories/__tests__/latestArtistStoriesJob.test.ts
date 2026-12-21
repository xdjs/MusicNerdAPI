import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { latestArtistStoriesJob } = await import("@/lib/stories/latestArtistStoriesJob");

const JOB = "20000000-0000-4000-8000-000000000001";
beforeEach(() => execute.mockReset());

it("returns the job, asking for the live one first and then a recent artist job", async () => {
  execute.mockResolvedValue([{ id: JOB, status: "done" }]);
  expect(await latestArtistStoriesJob("a1")).toEqual({ id: JOB, status: "done" });
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toMatch(/status = 'done' and created_at > now\(\) - interval '30 days'/);
  expect(text).toMatch(/status = 'failed' and updated_at > now\(\) - interval '24 hours'/);
  expect(text).toMatch(/order by \(status in \('pending', 'running'\)\) desc, created_at desc/);
  expect(params).toEqual(["a1", "stories_generate"]);
});

it("returns null with no job, or a row that is not a job", async () => {
  execute.mockResolvedValueOnce([]);
  expect(await latestArtistStoriesJob("a1")).toBeNull();
  execute.mockResolvedValueOnce([{ id: "nope", status: "odd" }]);
  expect(await latestArtistStoriesJob("a1")).toBeNull();
});
