import { expect, it, vi } from "vitest";
import { loadStoryInventory } from "../loadStoryInventory";
import { row, current, credit } from "./fixture";
const subject = {
  match: "recording" as const,
  artistIds: [row.artistId],
  recordingId: row.recordingId,
  releaseId: null,
};
it("merges automatic cards into the same coverage lookup used by the research worker", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([row, credit])
    .mockResolvedValueOnce([{ ...current, proofKey: row.id }]);
  const result = await loadStoryInventory({ execute }, subject);
  expect(result.editions).toHaveLength(1);
  expect(result.credits).toHaveLength(1);
});
it("avoids queries for conflicts or unresolved subjects", async () => {
  const execute = vi.fn();
  for (const match of ["conflict", "unresolved"] as const) {
    expect(await loadStoryInventory({ execute }, { ...subject, match })).toEqual({
      editions: [],
      credits: [],
    });
  }
  expect(execute).not.toHaveBeenCalled();
});
