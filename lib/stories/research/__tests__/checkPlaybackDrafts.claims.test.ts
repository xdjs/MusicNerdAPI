import { expect, it, vi, beforeEach } from "vitest";
import { checkPlaybackDrafts } from "../checkPlaybackDrafts";
import { brief, draft, session, post } from "./fixture";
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

it("keeps unsupported roles, speech from metadata, duplicate keys and impossible scopes out of the checker", async () => {
  expect(
    await checkPlaybackDrafts(brief, [
      { ...draft, citIndex: 99 },
      { ...draft, citIndex: 3 },
      { ...draft, kind: "album" },
      { ...draft, text: "" },
      { ...draft, text: "Red Pencil said, “I wrote it alone.”" },
      { ...draft, headline: "a".repeat(121) },
    ]),
  ).toEqual({ state: "no_candidates", candidates: [] });
  expect(
    await checkPlaybackDrafts(brief, [
      { ...discovery, recommendedArtist: null },
      { ...discovery, recommendedArtist: "Red", text: "The publisher played piano." },
      { ...discovery, text: "Red Pencil told us about the session." },
      {
        ...discovery,
        text: "New Person and Red Pencil recorded together.",
        recommendedArtist: "New Person",
      },
    ]),
  ).toEqual({ state: "no_candidates", candidates: [] });
  await expect(checkPlaybackDrafts(brief, Array(9).fill(draft))).rejects.toThrow();
  expect(check).not.toHaveBeenCalled();
  await expect(
    checkPlaybackDrafts({ ...brief, evidence: [brief.evidence[0], brief.evidence[0]] }, [draft]),
  ).rejects.toThrow();
});
it("prefers the scarce track angle even when the writer used the same post for an artist story first", async () => {
  check.mockResolvedValueOnce([good, { ...good, index: 1 }]);
  const result = await checkPlaybackDrafts(brief, [{ ...draft, kind: "artist" }, draft]);
  expect(result.candidates.map(c => c.kind)).toEqual(["track"]);
});
it("keeps a real collaborator sharing a word when the name appears on the same page, never links the subject to itself", async () => {
  const target = {
    ...brief.target,
    artists: [{ ...brief.target.artists[0], name: "Red Chair" }, brief.target.artists[1]],
  };
  const named = { ...discovery, text: "Red Pencil played harmonium on Turn Again." };
  check.mockResolvedValueOnce([{ ...good, excerpt: session.document }]);
  const result = await checkPlaybackDrafts({ ...brief, target }, [
    named,
    { ...named, text: "Red Chair played", recommendedArtist: "Red Chair" },
  ]);
  expect(result.candidates).toHaveLength(1);
  expect(result.candidates[0].relatedName).toEqual("Red Pencil");
  expect(check.mock.calls[0][0]).toHaveLength(1);
});

it("keeps isolated positive verdicts on partial checks without treating omissions as a research miss", async () => {
  for (const checks of [
    [good],
    [good, good],
    [good, { ...good, index: 3 }],
    [good, { index: 1, supported: "false" }],
  ]) {
    check.mockResolvedValueOnce(checks);
    const result = await checkPlaybackDrafts(brief, [draft, discovery]);
    expect(result.state).toBe("incomplete");
    expect(result.candidates).toHaveLength(checks[1] === good ? 0 : 1);
  }
  check.mockResolvedValueOnce([{ index: 0, supported: false, excerpt: "" }]);
  expect(await checkPlaybackDrafts(brief, [draft])).toEqual({ state: "checked", candidates: [] });
});
