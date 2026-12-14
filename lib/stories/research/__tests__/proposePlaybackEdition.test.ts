import { it, expect, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import { proposePlaybackEdition } from "../proposePlaybackEdition";
import { b, r, post, draft } from "./fixture";
import { withArtistOperation } from "@/lib/ownership/withArtistOperation";
const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/ownership/withScopedArtistWrite", () => ({
  withScopedArtistWrite: (_id: string, work: (tx: { execute: typeof execute }) => unknown) =>
    work({ execute }),
}));
function propose(value: unknown) {
  return withArtistOperation(b, { expectedClaimId: null }, () => proposePlaybackEdition(value));
}
const proposal = {
  storyId: "11111111-2222-4222-8222-333333333333",
  validUntil: "2099-06-01T00:00:00.000Z",
  candidate: {
    state: "pending_review",
    artistId: b,
    kind: "track",
    headline: draft.headline,
    body: draft.text,
    sourceKind: post.sourceKind,
    sourceRevision: post.revision,
    sourceUrl: post.url,
    sourceId: post.id,
    excerpt: post.document,
    attribution: post.attribution,
    relatedName: null,
    recordingId: r,
    releaseId: null,
  },
};
it("binds an existing story and its current source, inserts only a pending edition, and never mutates the public story", async () => {
  execute.mockReset().mockResolvedValueOnce([{ storyId: proposal.storyId }]);
  expect(await propose(proposal)).toBe("proposed");
  expect(execute).toHaveBeenCalledTimes(1);
  const q = new PgDialect().sqlToQuery(execute.mock.calls[0][0]);
  for (const value of [
    "insert into story_editions",
    "from stories",
    "on conflict",
    "do nothing",
    "recording_credits",
    "s.is_own_post",
    "revision",
    "artist_id",
    "source_url",
    "position(",
    "s.text",
    "posted_at",
  ])
    expect(q.sql).toContain(value);
  for (const column of [
    "review_digest",
    "display_cleared",
    "insert into stories",
    "update stories",
  ])
    expect(q.sql).not.toContain(column);
  for (const arg of [post.document, post.revision, proposal.storyId, post.url, r, b])
    expect(q.params).toContain(arg);
  expect(q.sql).not.toContain(post.document);
});
it("denies elevated attributes, changed scope and malformed bindings, including stale duplicates", async () => {
  execute.mockReset().mockResolvedValue([]);
  for (const patch of [
    { state: "approved" },
    { reviewDigest: "a".repeat(64) },
    { displayCleared: true },
    { recordingId: null },
    { kind: "artist" },
    { sourceUrl: "https://another.example/a" },
    { artistId: r },
    { excerpt: "short" },
  ]) {
    expect(await propose({ ...proposal, candidate: { ...proposal.candidate, ...patch } })).toBe(
      "invalid",
    );
  }
  expect(await propose({ ...proposal, validUntil: "2020-01-01T00:00:00.000Z" })).toBe("invalid");
  expect(execute).not.toHaveBeenCalled();
  expect(await propose(proposal)).toBe("unchanged");
});

it("requires an active artist operation, including for internal worker calls", async () => {
  execute.mockReset();
  expect(await proposePlaybackEdition(proposal)).toBe("invalid");
  expect(execute).not.toHaveBeenCalled();
});
