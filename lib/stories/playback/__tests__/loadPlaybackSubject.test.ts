import { it, expect, vi } from "vitest";
import { loadPlaybackSubject } from "../loadPlaybackSubject";
import { playbackSchema } from "../schemas";
import { artistId, recordingId } from "./fixture";

it("reads the mapping and reviewed placements in the supplied transaction", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{ artistId, confidence: "manual", conflict: false }])
    .mockResolvedValueOnce([{ recordingId, releaseId: null, position: 1, artistId, active: true }]);
  const q = playbackSchema.parse({
    artist: { provider: "apple", id: "3" },
    track: { provider: "apple", id: "7" },
  });
  expect(await loadPlaybackSubject({ execute }, q)).toMatchObject({
    match: "recording",
    recordingId,
  });
  expect(execute).toHaveBeenCalledTimes(2);
});
it("does not interpret database failures as unknown subjects", async () => {
  const q = playbackSchema.parse({ artist: { provider: "musicnerd", id: artistId } });
  const execute = vi.fn().mockRejectedValue(new Error("lookup failed"));
  await expect(loadPlaybackSubject({ execute }, q)).rejects.toThrow("lookup failed");
});
