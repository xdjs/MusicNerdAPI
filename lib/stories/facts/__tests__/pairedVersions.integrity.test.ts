import { expect, it } from "vitest";
import { assessFact } from "../assessFact";
import { current, packet, row, versionId } from "./fixture";
import { stageSchema } from "../schemas";
import { compact, both, pair } from "./pairedVersionsFixture";

it("rejects separate support, invalid lengths, a second compact format or unsafe attribution", async () => {
  const version = {
    artistId: row.artistId,
    recordingId: row.recordingId,
    releaseId: null,
    subjects: [],
    factId: row.id,
    previousRevision: 0,
    versionId,
    validUntil: row.validUntil,
  };
  expect(stageSchema.safeParse({ ...version, packet: both }).success).toBe(true);
  for (const p of [
    { ...both, format: "compact" },
    { ...packet, compact: { ...compact, sourceUrl: "https://other.example/page" } },
    { ...packet, compact: { ...compact, headline: "a".repeat(61) } },
    { ...packet, compact: { ...compact, body: "a".repeat(201) } },
    { ...packet, compact: { ...compact, body: "  " } },
  ])
    expect(stageSchema.safeParse({ ...version, packet: p }).success).toBe(false);
  const url = "https://www.youtube.com/watch?v=ABCDEFGHIJK";
  const other = {
    ...both,
    draft: {
      ...both.draft,
      sourceUrl: url,
      body: "The first take was used.",
      attribution: "video_description",
    },
    compact: { ...compact, body: "The band says they used take one." },
  };
  const invalid = {
    ...pair,
    packet: other,
    decision: "approve",
    decisionVersion: versionId,
    eventCount: 1,
  };
  const src = { ...current, url, attribution: "video_description" };
  const safe = { ...other, compact: { ...compact, body: "Take one was used." } };
  expect(assessFact({ ...invalid, packet: safe }, src)?.review.state).toBe("live");
  expect(assessFact(invalid, src)?.review).toMatchObject({ state: "blocked", compact: null });
});
