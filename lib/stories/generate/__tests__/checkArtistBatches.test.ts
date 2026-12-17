import { expect, it, vi } from "vitest";
import { checkArtistBatches } from "../checkArtistBatches";
const check = vi.hoisted(() => vi.fn());
vi.mock("../checkStorySupport", () => ({ checkStorySupport: check }));
const items = Array.from({ length: 8 }, (_, index) => ({
  index,
  headline: "H",
  text: "T",
  document: "D",
}));
it("contains incorrect IDs and a failed group, and retries through the job if all groups fail", async () => {
  check.mockResolvedValueOnce([
    { index: 1, supported: true },
    { index: 4, supported: true },
  ]);
  check.mockRejectedValueOnce(new Error("one"));
  expect((await checkArtistBatches(items)).map(r => r.index)).toEqual([1]);
  check.mockRejectedValue(new Error("down"));
  await expect(checkArtistBatches(items)).rejects.toThrow("down");
});
