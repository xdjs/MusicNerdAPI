import { expect, it, vi, beforeEach } from "vitest";
import { preparePlaybackResearch } from "../preparePlaybackResearch";
import { a, b, r, release, page, post, session, song } from "./fixture";
const { execute } = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({
  db: {
    transaction: (fn: (tx: { execute: typeof execute }) => unknown, opts: unknown) => {
      expect(opts).toEqual({ isolationLevel: "repeatable read", accessMode: "read only" });
      return fn({ execute });
    },
  },
}));
const input = { track: { provider: "apple", id: "101" } };
const billed = [a, b].map((artistId, i) => ({
  artistId,
  recordingId: r,
  releaseId: release,
  position: i + 1,
  active: true,
}));
const titles = song.artists.map(s => ({
  ...s,
  recordingConflict: false,
  track: "Turn Again",
  album: "Rooms",
}));
beforeEach(() => execute.mockReset());
it("returns no text or search plan for unknown and inconsistent anchors", async () => {
  execute.mockResolvedValueOnce([]);
  expect(await preparePlaybackResearch(input)).toEqual({ state: "identity", reason: "unresolved" });
  expect(execute).toHaveBeenCalledTimes(1);
  execute
    .mockResolvedValueOnce(billed)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(titles.slice(1));
  await expect(preparePlaybackResearch(input)).rejects.toThrow();
});
it("builds an internal brief over current sources, independent of seen, image, format or title guesses", async () => {
  execute
    .mockResolvedValueOnce(billed)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(titles)
    .mockResolvedValueOnce([{ id: post.id }, { id: page.id }, { id: session.id }])
    .mockResolvedValueOnce([page, session, { raw: "unreadable" }, post])
    .mockResolvedValueOnce([]);
  const brief = await preparePlaybackResearch({
    ...input,
    format: "compact",
    requireImage: true,
    seen: [a],
    limit: 1,
  });
  expect(brief.state).toBe("research");
  if (brief.state !== "research") throw Error();
  expect(brief.target).toEqual(song);
  expect(brief.missing).toEqual(["track", "artist", "discovery"]);
  expect(brief.evidence.map(e => e.id)).toEqual([post.id, session.id, page.id]);
});
it("rejects malformed input and refuses to search on an unverified track", async () => {
  await expect(preparePlaybackResearch({ title: "Turn Again" })).rejects.toThrow();
  expect(execute).not.toHaveBeenCalled();
  execute
    .mockResolvedValueOnce([{ artistId: a, confidence: "manual", conflict: false }])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([]);
  expect(
    await preparePlaybackResearch({
      ...input,
      artist: { provider: "apple", id: "11" },
      kinds: ["track"],
    }),
  ).toEqual({ state: "identity", reason: "unresolved" });
});
it("retains a title in the page heading as a review lead without fabricating a citation", async () => {
  execute
    .mockResolvedValueOnce(billed)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce(titles)
    .mockResolvedValueOnce([{ id: page.id }])
    .mockResolvedValueOnce([{ ...page, heading: "Turn Again", document: "Mix by The Room" }])
    .mockResolvedValueOnce([]);
  expect(await preparePlaybackResearch(input)).toMatchObject({
    state: "research",
    references: [{ reason: "heading", url: page.url }],
    evidence: [],
  });
});
