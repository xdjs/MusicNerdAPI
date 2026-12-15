import { it, expect, vi } from "vitest";
import { hasStoryReviews } from "../hasStoryReviews";
it("allows the pre-migration baseline and complete schema only", async () => {
  const execute = vi
    .fn()
    .mockResolvedValueOnce([{ installed: 0 }])
    .mockResolvedValueOnce([{ installed: 9 }])
    .mockResolvedValueOnce([{ installed: 8 }])
    .mockResolvedValueOnce([{ installed: 4 }])
    .mockResolvedValueOnce([]);
  expect(await hasStoryReviews({ execute })).toBe(false);
  expect(await hasStoryReviews({ execute })).toBe(true);
  await expect(hasStoryReviews({ execute })).rejects.toThrow();
  await expect(hasStoryReviews({ execute })).rejects.toThrow();
  await expect(hasStoryReviews({ execute })).rejects.toThrow();
});
