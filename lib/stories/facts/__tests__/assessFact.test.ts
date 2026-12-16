import { expect, it } from "vitest";
import { assessFact } from "../assessFact";
import { packet, row, gate, draft, current, versionId, profile } from "./fixture";

it("uses a real, currently public passage for every new automatic story", () => {
  const result = assessFact(row, current);
  expect(result?.review).toMatchObject({
    state: "live",
    reason: "automatic",
    confidenceFloorBps: 9851,
    kind: "track",
  });
  expect(result?.edition?.card).toMatchObject({
    id: row.id,
    text: draft.body,
    source: { citation: { excerpt: draft.excerpt } },
  });
  expect(result?.credit).toBeNull();
  for (const invalid of [
    null,
    { ...current, document: "Source changed" },
    { ...current, url: "https://example.org/private" },
    { ...current, artistId: profile },
    { ...current, revision: "c".repeat(64) },
  ]) {
    const r = assessFact(row, invalid);
    expect(r?.review).toMatchObject({ state: "blocked", sourceUrl: null, text: null });
    expect(r?.edition).toBeNull();
  }
});
it("won't let a high score or human approval override a hard stop", () => {
  const approved = { ...row, decision: "approve", decisionVersion: versionId, eventCount: 1 };
  for (const field of ["rights", "identity", "scope", "supported", "uncontested"])
    expect(
      assessFact({ ...approved, packet: { ...packet, gate: { ...gate, [field]: false } } }, current)
        ?.edition,
    ).toBeNull();
  for (const changes of [
    { recordingId: profile },
    { subjectTitle: "Blue River (Remix)" },
    { scopeActive: false },
    { validUntil: "2001-01-01T00:00:00.000Z" },
    { artistId: profile },
  ]) {
    expect(assessFact({ ...approved, ...changes }, current)?.edition).toBeNull();
  }
  expect(assessFact({ ...row, packet: { ...packet, score: 1 } }, current)).toBeNull();
  expect(
    assessFact(
      { ...row, packet: { ...packet, draft: { ...draft, excerpt: "Prod. by someone" } } },
      current,
    ),
  ).toBeNull();
});
it("keeps uncertain prose private and checks exact version approval", () => {
  const uncertain = { ...row, audit: null };
  expect(assessFact(uncertain, current)?.review).toMatchObject({
    state: "pending",
    text: draft.body,
  });
  expect(assessFact(uncertain, current)?.edition).toBeNull();
  expect(
    assessFact(
      { ...uncertain, decision: "approve", decisionVersion: versionId, eventCount: 1 },
      current,
    )?.review.reason,
  ).toBe("approved");
  expect(
    assessFact(
      { ...uncertain, decision: "approve", decisionVersion: profile, eventCount: 1 },
      current,
    )?.edition,
  ).toBeNull();
});
it("a dispute or withdrawal pauses even a high-confidence fact across rewrites", () => {
  for (const decision of ["dispute", "withdraw"]) {
    const reported = {
      ...row,
      decision,
      decisionVersion: versionId,
      eventCount: 2,
      lastReport: "Only an admin can read this",
    };
    const r = assessFact(reported, current);
    expect(r?.review.state).toBe(decision === "dispute" ? "disputed" : "withdrawn");
    expect(r?.edition).toBeNull();
    expect(r?.review).not.toHaveProperty("lastReport");
    expect(
      assessFact({ ...reported, versionId: profile, revision: 2 }, current)?.review,
    ).toMatchObject({ state: "pending", reason: "prior_hold" });
  }
});
it("checks the full and compact versions against the same title and scope rules", () => {
  const url = "https://www.instagram.com/p/Abc12/";
  const meta = { sourceKind: "social", attribution: "shared_caption" } as const;
  const page = { ...current, ...meta, url };
  const edited = { ...draft, ...meta, sourceUrl: url };
  const revised = {
    ...row,
    packet: {
      ...packet,
      draft: edited,
      compact: { headline: "“Blue River”", body: "They kept the first take." },
    },
    decision: "approve",
    decisionVersion: versionId,
    eventCount: 1,
  };
  expect(assessFact(revised, page)?.edition?.card.headline).toBe("The first take");
  for (const body of [
    "Day One says this was a first.",
    "A ‘perfect’ first take.",
    "Listen to Blue River now.",
  ]) {
    const invalid = {
      ...revised,
      packet: { ...revised.packet, compact: { ...revised.packet.compact, body } },
    };
    expect(assessFact(invalid, page)?.edition, body).toBeNull();
  }
});
