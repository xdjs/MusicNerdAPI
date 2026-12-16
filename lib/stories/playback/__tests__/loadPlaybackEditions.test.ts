import { expect, it, vi } from "vitest";
import { loadPlaybackEditions } from "../loadPlaybackEditions";
import { reviewDigest } from "../reviewDigest";
import { artistId, recordingId, edition, source } from "./fixture";
const subject = {
  match: "recording" as const,
  artistIds: [artistId],
  recordingId,
  releaseId: null,
};
const approved = { ...edition, reviewDigest: reviewDigest(edition) };
it("isolates malformed records and binds each edition to its own current source", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{}, approved, { ...approved, sourceId: artistId }])
    .mockResolvedValueOnce([
      { id: "bad" },
      { ...source, proofKey: edition.storyId + ":" + edition.format },
    ]);
  const rows = await loadPlaybackEditions({ execute }, subject);
  expect(rows).toHaveLength(1);
  expect(rows[0].card.id).toBe(edition.storyId);
});
it("does not query evidence for an unresolved identity or absent inventory", async () => {
  const execute = vi.fn().mockResolvedValue([]);
  expect(await loadPlaybackEditions({ execute }, { ...subject, artistIds: [] })).toEqual([]);
  expect(execute).not.toHaveBeenCalled();
  expect(await loadPlaybackEditions({ execute }, subject)).toEqual([]);
  expect(execute).toHaveBeenCalledTimes(1);
});
it("never reports partial coverage as a complete read", async () => {
  const execute = vi.fn().mockResolvedValue(Array(513).fill(approved));
  await expect(loadPlaybackEditions({ execute }, subject)).rejects.toThrow();
});
