import { beforeEach, expect, it, vi } from "vitest";
import type { SQL } from "drizzle-orm";
import { renderSql } from "@/lib/db/__tests__/renderSql";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db/db", () => ({ db: { execute } }));
const { songAlreadyResearched } = await import("@/lib/stories/songAlreadyResearched");
const { songTitleSaid } = await import("@/lib/stories/songTitleSaid");

beforeEach(() => execute.mockReset());

it("says a title the same however a service decorates or spells it", () => {
  const said = songTitleSaid("Remind Me to Forget");
  for (const title of [
    "remind me to forget",
    "Remind Me To Forget (feat. Miguel)",
    "Remind Me to Forget - Single",
    "Remind  Me, to Forget!",
    "Remind Me to Forget [Remastered]",
  ])
    expect(songTitleSaid(title)).toBe(said);
  expect(songTitleSaid("Remind Me")).not.toBe(said);
  expect(songTitleSaid(" - ")).toBe("");
});

it("finds a finished song job for the artist under any spelling of the title", async () => {
  execute.mockResolvedValue([{ track: "Other Song" }, { track: "Remind Me to Forget" }]);
  expect(await songAlreadyResearched("a1", "REMIND ME TO FORGET (feat. Miguel)")).toBe(true);
  expect(await songAlreadyResearched("a1", "Stranger Things")).toBe(false);
  const { text, params } = renderSql(execute.mock.calls[0][0] as SQL);
  expect(text).toMatch(/status = 'done'/);
  expect(text).toMatch(/interval '30 days'/);
  // Song jobs only: an artist job has no target, and the older track packet no passage count.
  expect(text).toMatch(/state->'research'->'passageCount' is not null/);
  expect(params).toEqual(["a1", "stories_generate"]);
});

it("asks nothing for a title that says nothing", async () => {
  expect(await songAlreadyResearched("a1", " - ")).toBe(false);
  expect(execute).not.toHaveBeenCalled();
});
