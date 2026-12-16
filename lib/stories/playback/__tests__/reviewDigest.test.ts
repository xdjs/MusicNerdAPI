import { it, expect } from "vitest";
import { reviewDigest } from "../reviewDigest";
import { edition } from "./fixture";
it("uses a stable versioned seal, including imagery, CTA, clearance window and source identity", () => {
  const sealed = reviewDigest(edition);
  expect(sealed).toMatch(/^[0-9a-f]{64}$/);
  expect(reviewDigest({ ...edition, reviewDigest: sealed })).toBe(sealed);
  for (const changed of [
    { sourceId: edition.storyId },
    { sourceRevision: "b".repeat(64) },
    { sourceUrl: edition.sourceUrl + "2" },
    { sourceKind: "social" as const },
    { ctaUrl: "https://studio.example" },
    { ctaLabel: "Play" },
    { validUntil: "2099-01-02T00:00:00.000Z" },
    { imageUrl: "https://img.example/1" },
  ]) {
    expect(reviewDigest({ ...edition, ...changed })).not.toBe(sealed);
  }
});
