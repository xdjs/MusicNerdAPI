import { expect, it, vi, beforeEach } from "vitest";
import { checkPlaybackDrafts } from "../checkPlaybackDrafts";
import { brief, draft, post } from "./fixture";
const { check } = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("../checkPlaybackSupport", () => ({ checkPlaybackSupport: check }));
vi.mock("@/lib/ai/generateObject", () => ({
  generateObject: () => {
    throw Error("Unmocked model");
  },
}));
const good = { supported: true, excerpt: post.document, index: 0 };
beforeEach(() => check.mockReset());

it("never treats a quote that omits the recording as evidence on the recording", async () => {
  const excerpt = "The chorus was recorded at the house while rain fell.";
  const modified = brief.evidence.map(e => ({ ...e, passage: e.passage + " " + excerpt }));
  check.mockResolvedValueOnce([{ ...good, excerpt }]);
  expect((await checkPlaybackDrafts({ ...brief, evidence: modified }, [draft])).candidates).toEqual(
    [],
  );
});
it("cannot use a checker’s cropped excerpt to move a remix to another version", async () => {
  const text = "The Turn Again (Dance Mix) intro was recorded outside in the rain.";
  const evidence = [{ ...brief.evidence[0], passage: text }];
  check.mockResolvedValueOnce([{ ...good, excerpt: text }]);
  const outcome = await checkPlaybackDrafts({ ...brief, evidence }, [draft]);
  expect(outcome.candidates).toEqual([]);
  const mixed = [
    {
      ...brief.evidence[0],
      passage: post.document + " The second song was Turn Again (Night Mix).",
    },
  ];
  check.mockReset().mockResolvedValueOnce([good]);
  expect((await checkPlaybackDrafts({ ...brief, evidence: mixed }, [draft])).candidates).toEqual(
    [],
  );
});

it("never orders a checker to use another recording's video description for the current track", async () => {
  const video = {
    ...brief.evidence[1],
    index: 1,
    lead: "release" as const,
    passage: "A different song for the album Rooms was produced by Lake Stone.",
  };
  const outcome = await checkPlaybackDrafts({ ...brief, evidence: [video] }, [
    { ...draft, text: "Lake Stone produced Turn Again." },
  ]);
  expect(outcome).toEqual({ state: "no_candidates", candidates: [] });
  expect(check).not.toHaveBeenCalled();
});
