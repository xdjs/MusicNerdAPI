import { expect, it } from "vitest";
import { assessFact } from "../assessFact";
import { current, packet, row, audit, versionId } from "./fixture";
import { compact, pair, list } from "./pairedVersionsFixture";

it("returns two exact citations under a single reviewable fact, sharing the same source and seen ID", async () => {
  const editions = await list(pair);
  expect(editions.map(e => e.format)).toEqual(["standard", "compact"]);
  for (const [index, e] of editions.entries()) {
    const copy = index ? compact : packet.draft;
    expect(e.card).toMatchObject({
      id: row.id,
      headline: copy.headline,
      text: copy.body,
      source: {
        citation: { headline: copy.headline, text: copy.body, excerpt: packet.draft.excerpt },
      },
    });
  }
  expect(assessFact(pair, current)?.review).toMatchObject({
    state: "live",
    reason: "automatic",
    format: "standard",
    compact: { headline: compact.headline, text: compact.body },
  });
  expect(assessFact(row, current)?.review).toMatchObject({ compact: null });
  expect(assessFact(pair, null)?.review).toMatchObject({ state: "blocked", compact: null });
});
it("one-length calibration cannot clear a second length and disputing the fact suppresses both", async () => {
  expect(assessFact({ ...pair, audit }, current)?.review.state).toBe("pending");
  expect(await list({ ...pair, audit })).toEqual([]);
  for (const decision of ["dispute", "withdraw"]) {
    const held = { ...pair, eventCount: 1, decisionVersion: versionId, decision };
    expect(await list(held)).toEqual([]);
    expect(assessFact(held, current)?.review.compact?.text).toBe(compact.body);
  }
  expect(
    await list({
      ...pair,
      audit: null,
      eventCount: 2,
      decision: "approve",
      decisionVersion: versionId,
    }),
  ).toHaveLength(2);
});
