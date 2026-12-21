import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { storyResearchLimitReached, STORIES_DAILY_RESEARCH_DEFAULT } =
  await import("@/lib/stories/storyResearchLimitReached");

beforeEach(() => execute.mockReset());
afterEach(() => vi.unstubAllEnvs());
const runs = (n: unknown) => execute.mockResolvedValueOnce([{ runs: n }]);

it("counts every stories job of the last 24 hours against the default allowance", async () => {
  runs(STORIES_DAILY_RESEARCH_DEFAULT - 1);
  expect(await storyResearchLimitReached()).toBe(false);
  runs(STORIES_DAILY_RESEARCH_DEFAULT);
  expect(await storyResearchLimitReached()).toBe(true);
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toMatch(
    /from artist_research_jobs\s+where kind = \$1 and created_at > now\(\) - interval '24 hours'/,
  );
  expect(params).toEqual(["stories_generate"]);
});

it("uses STORIES_DAILY_RESEARCH_MAX when it is a positive whole number, else the default", async () => {
  vi.stubEnv("STORIES_DAILY_RESEARCH_MAX", "3");
  runs(3);
  expect(await storyResearchLimitReached()).toBe(true);
  runs(2);
  expect(await storyResearchLimitReached()).toBe(false);
  for (const bad of ["0", "-5", "many", ""]) {
    vi.stubEnv("STORIES_DAILY_RESEARCH_MAX", bad);
    runs(5);
    expect(await storyResearchLimitReached()).toBe(false);
  }
});

it("never switches research off over a count it can't read", async () => {
  runs("lots");
  expect(await storyResearchLimitReached()).toBe(false);
  execute.mockResolvedValueOnce([]);
  expect(await storyResearchLimitReached()).toBe(false);
});
