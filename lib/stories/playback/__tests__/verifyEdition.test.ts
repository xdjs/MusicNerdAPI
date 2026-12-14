import { expect, it } from "vitest";
import { verifyEdition } from "../verifyEdition";
import { reviewDigest } from "../reviewDigest";
import { edition, source } from "./fixture";

const reviewed = { ...edition, reviewDigest: reviewDigest(edition) };

it("returns the exact supported wording and URL, never internal evidence or review data", () => {
  const verified = verifyEdition(reviewed, source);
  expect(verified?.card.source.citation).toEqual({
    url: source.url,
    version: 1,
    headline: edition.headline,
    text: edition.body,
    excerpt: edition.excerpt,
  });
  expect(verified?.card.scope).toBe("recording");
  expect(JSON.stringify(verified)).not.toContain("After.");
  expect(JSON.stringify(verified)).not.toContain("review");
});
it("rejects changed, private, unreviewed, misbound and stale evidence", () => {
  for (const patch of [
    { sourceId: edition.artistId },
    { artistId: edition.sourceId },
    { kind: "discovery" },
    { recordingId: edition.storyId },
    { releaseId: edition.artistId },
    { format: "compact" },
    { body: "Another" },
    { storyId: edition.artistId },
    { originalHeadline: "Unreviewed" },
    { originalBody: "Unreviewed" },
    { headline: "Another" },
    { sourceTitle: "New" },
    { imageUrl: "https://images.example/2" },
    { excerpt: edition.excerpt + " After." },
    { validUntil: "2099-12-01T00:00:00.000Z" },
    { displayCleared: false },
    { reviewDigest: null },
    { withdrawn: true },
  ]) {
    expect(verifyEdition({ ...reviewed, ...patch }, source), JSON.stringify(patch)).toBeNull();
  }
  for (const patch of [
    { revision: "b".repeat(64) },
    { id: edition.artistId },
    { artistId: edition.storyId },
    { sourceKind: "social" },
    { url: "https://studio.example/elsewhere" },
    { document: "Unrelated" },
    { document: "" },
    { document: 42 },
  ]) {
    expect(verifyEdition(reviewed, { ...source, ...patch })).toBeNull();
  }
  expect(verifyEdition(reviewed, null)).toBeNull();
  expect(verifyEdition(null, source)).toBeNull();
});
it("does not allow even a new digest to clear malformed evidence", () => {
  for (const patch of [
    { validUntil: "2000-01-01T00:00:00.000Z" },
    { recordingId: null },
    { kind: "artist" as const },
    { kind: "album" as const },
    { body: "a".repeat(401) },
    { body: "" },
    { headline: " " },
    { headline: "1".repeat(61), format: "compact" as const },
    { excerpt: "first take" },
    { ctaLabel: "Play", ctaUrl: "https://studio.example/song" },
    { imageUrl: "https://example.org/a?token=private" },
  ]) {
    const row = { ...edition, ...patch };
    expect(verifyEdition({ ...row, reviewDigest: reviewDigest(row) }, source)).toBeNull();
  }
});
