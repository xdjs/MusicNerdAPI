import { expect, it, vi, beforeEach } from "vitest";
import { checkPlaybackDrafts } from "../checkPlaybackDrafts";
import { brief, draft, session, post, b, r } from "./fixture";
const { check } = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("../checkPlaybackSupport", () => ({ checkPlaybackSupport: check }));
vi.mock("@/lib/ai/generateObject", () => ({
  generateObject: () => {
    throw Error("Unmocked model");
  },
}));
const good = { supported: true, excerpt: post.document, index: 0 };
const discovery = {
  ...draft,
  kind: "discovery",
  text: "Day One and Red Pencil recorded the harmonium for Turn Again.",
  headline: "A harmonium",
  citIndex: 2,
  recommendedArtist: "Red Pencil",
};
beforeEach(() => check.mockReset());

it("retains bound evidence for human review without persisting the full document", async () => {
  check.mockResolvedValueOnce([good, { ...good, index: 1, excerpt: session.document }]);
  const result = await checkPlaybackDrafts(brief, [{}, draft, discovery]);
  expect(result.candidates).toHaveLength(2);
  expect(result.candidates[0]).toMatchObject({
    state: "pending_review",
    artistId: b,
    kind: "track",
    sourceKind: "social",
    sourceId: post.id,
    sourceRevision: post.revision,
    sourceUrl: post.url,
    attribution: "shared_caption",
    recordingId: r,
    releaseId: null,
    excerpt: post.document,
    headline: draft.headline,
    body: draft.text,
  });
  expect(result.candidates[1]).toMatchObject({
    attribution: "video_description",
    kind: "discovery",
    recordingId: r,
    relatedName: "Red Pencil",
  });
  expect(result.candidates[0]).not.toHaveProperty("document");
  expect(result.candidates[0]).not.toHaveProperty("reviewDigest");
  expect(result.state).toBe("checked");
  expect(check.mock.calls[0][0]).toEqual([
    {
      index: 0,
      kind: "track",
      artist: "Red Pencil",
      subject: "Turn Again",
      attribution: "shared_caption",
      headline: draft.headline,
      text: draft.text,
      document: post.document,
    },
    {
      index: 1,
      kind: "discovery",
      artist: "Day One",
      subject: "Turn Again",
      attribution: "video_description",
      headline: discovery.headline,
      text: discovery.text,
      document: session.document,
    },
  ]);
});
it("drops missing or conflicting checks, context substitution and ungrounded excerpts", async () => {
  for (const verdict of [
    [],
    [good, good],
    [good, { ...good, supported: false }],
    [{ ...good, index: 4 }],
    [{ ...good, excerpt: "Rain" }],
    [{ ...good, excerpt: session.document }],
    [{ ...good, supported: false }],
  ]) {
    check.mockResolvedValueOnce(verdict);
    expect((await checkPlaybackDrafts(brief, [draft])).candidates).toEqual([]);
  }
});
