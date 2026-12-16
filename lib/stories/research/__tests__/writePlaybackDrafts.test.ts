import { expect, it, vi, beforeEach } from "vitest";
import { writePlaybackDrafts } from "../writePlaybackDrafts";
import { brief, draft, r } from "./fixture";
const { generate } = vi.hoisted(() => ({ generate: vi.fn() }));
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: generate }));
beforeEach(() => generate.mockReset());

it("writes privately only when there is usable support and avoids retries inside the call", async () => {
  expect(await writePlaybackDrafts({ ...brief, evidence: [] })).toEqual([]);
  expect(
    await writePlaybackDrafts({
      ...brief,
      evidence: brief.evidence.filter(e => e.lead === "artist").map(e => ({ ...e, index: 1 })),
      missing: ["track"],
    }),
  ).toEqual([]);
  expect(generate).not.toHaveBeenCalled();
  generate.mockResolvedValueOnce({ output: { stories: [{}, draft] } });
  expect(await writePlaybackDrafts(brief)).toEqual([draft]);
  expect(generate.mock.calls[0][0].maxRetries).toBe(0);
});
it("rejects out-of-scope, dangerous or renumbered packets before the writer call", async () => {
  for (const patch of [
    { index: 8 },
    { artistId: r },
    { url: "https://open.spotify.com/artist/a" },
    { passage: "" },
  ]) {
    await expect(
      writePlaybackDrafts({ ...brief, evidence: [{ ...brief.evidence[0], ...patch }] }),
    ).rejects.toThrow();
  }
  expect(generate).not.toHaveBeenCalled();
});
