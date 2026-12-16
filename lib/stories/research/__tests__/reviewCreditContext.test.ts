import { expect, it } from "vitest";
import { reviewCreditContext } from "../reviewCreditContext";
import { buildPlaybackPrompt } from "../buildPlaybackPrompt";
import { nextResearchStep } from "../nextResearchStep";
import { brief, song, page, r } from "./fixture";
const credit = {
  creditedAs: "Lake Stone",
  role: "producer" as const,
  sourceUrl: "https://artist.example/track/turn-again",
};
const feature = {
  ...page,
  document:
    "A prior artist anecdote. ".repeat(100) +
    "The group took tapes to Lake Stone, who played them for the house band.",
};
it("opens another window of an already known feature, separate from the artist passage", () => {
  const hints = reviewCreditContext(song, [credit], [feature]);
  expect(hints).toHaveLength(1);
  const item = hints[0];
  expect(item).toMatchObject({
    artistId: page.artistId,
    sourceUrl: page.url,
    creditUrl: credit.sourceUrl,
    creditedAs: "Lake Stone",
    sourceRevision: page.revision,
  });
  expect(feature.document.includes(item.passage)).toBe(true);
  expect(item.passage).toContain("Lake Stone");
  expect(item.passage.length).toBeLessThanOrEqual(850);
  const data = { ...brief, evidence: [], credits: [credit], creditContext: hints };
  expect(buildPlaybackPrompt(data).prompt).not.toContain("Lake Stone");
  const plan = {
    kind: "track",
    remainingMicros: 10000,
    prices: { exa: 7000 },
    scopes: {},
    targetWindow: "unknown",
    receipts: [],
  };
  const first = nextResearchStep({ ...data, creditContext: [] }, plan);
  const revised = nextResearchStep(data, plan);
  expect(revised.action).toBe("check_credits");
  expect(revised.key).not.toEqual(first.key);
  const search = nextResearchStep(data, {
    ...plan,
    receipts: [{ key: revised.key, outcome: "miss", until: "2099-01-01T00:00:00Z" }],
  });
  expect(search.action).toBe("exa");
  expect(search.query).not.toContain("Lake Stone");
});
it("avoids short aliases, different owners, conflicted sources and mere substrings", () => {
  const ambiguous = { ...credit, creditedAs: "Z" };
  const rows = [
    {},
    { ...feature, artistId: r },
    { ...feature, document: "The members called themselves Lake Stones." },
    { ...page, document: "Z worked late." },
  ];
  expect(reviewCreditContext(song, [ambiguous, credit], rows)).toEqual([]);
  expect(
    reviewCreditContext(song, [credit], [feature, { ...feature, revision: "b".repeat(64) }]),
  ).toEqual([]);
  expect(reviewCreditContext({ ...song, recording: null }, [credit], [feature])).toEqual([]);
  expect(reviewCreditContext(song, [credit], [{ ...feature, url: credit.sourceUrl }])).toEqual([]);
});

it("keeps another song's heading attached to the hint, out of the evidence passage", () => {
  const other = {
    ...page,
    heading: "Elsewhere (official video)",
    url: "https://www.youtube.com/watch?v=abcdefghijk",
    attribution: "video_description" as const,
    document: "Produced by Lake Stone for the group's record Rooms.",
  };
  const hints = reviewCreditContext(song, [credit], [other]);
  expect(hints).toMatchObject([
    { sourceHeading: other.heading, attribution: "video_description", passage: other.document },
  ]);
  const input = { ...brief, credits: [credit], creditContext: hints };
  expect(buildPlaybackPrompt(input).prompt).not.toContain(other.heading);
  expect(
    nextResearchStep(
      { ...input, evidence: [] },
      {
        kind: "track",
        remainingMicros: 7000,
        prices: { exa: 7000 },
        scopes: {},
        targetWindow: "unknown",
        receipts: [],
      },
    ).action,
  ).toBe("check_credits");
});
