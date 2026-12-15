import { expect, it } from "vitest";
import { assessFact } from "../assessFact";
import { packet, row, draft, current, credit, active, profile } from "./fixture";

it("renders only the exact current role, without a performer inference, invented excerpt or score", () => {
  const r = assessFact(credit);
  expect(r?.review).toMatchObject({
    state: "live",
    basis: "exact_credit",
    confidenceFloorBps: null,
  });
  expect(r?.credit).toEqual({
    id: credit.id,
    artistId: credit.artistId,
    recordingId: credit.recordingId,
    recordingTitle: row.subjectTitle,
    creditedAs: "K.",
    roleAsPrinted: "Producer",
    sourceUrl: active.sourceUrl,
  });
  expect(r?.edition).toBeNull();
  for (const value of [
    null,
    { ...active, role: "featured" },
    { ...active, creditedAs: "K. aka Pete" },
    { ...active, recordingId: profile },
    { ...active, reviewedAt: "2026-02-01T00:00:00.000Z" },
  ])
    expect(assessFact({ ...credit, activeCredit: value })?.credit).toBeFalsy();
  const linked = { ...active, linkedArtistId: profile };
  const named = { ...credit, activeCredit: linked, packet: { ...credit.packet, entry: linked } };
  expect(assessFact(named)?.credit).toBeNull();
  expect(assessFact({ ...named, subjects: [profile] })?.credit).toBeTruthy();
});
it("binds a short Page byline to its own revision and a whole unambiguous line", () => {
  const evidence = {
    type: "vault",
    sourceKind: "vault",
    sourceId: current.id,
    revision: current.revision,
  };
  const entry = { ...active, roleAsPrinted: "Prod. by", sourceUrl: current.url };
  const v = { ...credit, packet: { ...credit.packet, entry, evidence }, activeCredit: entry };
  const source = { ...current, document: "Blue River\nProd. by K." };
  expect(assessFact(v, source)?.credit?.creditedAs).toBe("K.");
  for (const changed of [
    null,
    { ...source, document: "Not Prod. by K." },
    { ...source, document: "Prod. by K. and S." },
    { ...source, revision: "a".repeat(63) + "b" },
  ])
    expect(assessFact(v, changed)?.credit).toBeNull();
});
it("offers the exact published support and work title in review but redacts them on loss of source", () => {
  expect(assessFact(row, current)?.review).toMatchObject({
    artistName: row.artistName,
    subjectTitle: row.subjectTitle,
    sourceTitle: packet.sourceTitle,
    excerpt: draft.excerpt,
    validUntil: row.validUntil,
    format: "standard",
    attribution: "page",
  });
  expect(assessFact(row, null)?.review).toMatchObject({
    artistName: null,
    subjectTitle: null,
    excerpt: null,
    attribution: null,
    sourceTitle: null,
  });
  expect(assessFact(credit)?.credit).toHaveProperty("recordingTitle", row.subjectTitle);
  expect(assessFact({ ...credit, subjectTitle: null })?.credit).toBeNull();
});

it("keeps a literal byline in its own archive section bound to the exact source revision", () => {
  const evidence = {
    type: "vault",
    sourceKind: "vault",
    sourceId: current.id,
    revision: current.revision,
  };
  const entry = { ...active, roleAsPrinted: "Prod. by", sourceUrl: current.url };
  const fact = { ...credit, packet: { ...credit.packet, entry, evidence }, activeCredit: entry };
  const page = (line: string) => ({
    ...current,
    document: "Blue River\u2029" + line + "\u2029More music",
  });
  const isolated = page("Prod. by K.");
  expect(assessFact(fact, isolated)?.credit?.creditedAs).toBe("K.");
  for (const other of [
    page("Not Prod. by K."),
    page("Prod. by K. and S."),
    page("Prod. by\u2029K."),
    page("Mixed by K."),
    page(""),
    { ...isolated, revision: "a".repeat(63) + "b" },
  ]) {
    expect(assessFact(fact, other)?.credit).toBeNull();
  }
});
