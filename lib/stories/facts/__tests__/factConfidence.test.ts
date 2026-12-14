import { expect, it } from "vitest";
import { factConfidence } from "../factConfidence";
import { audit, credit, gate, packet } from "./fixture";
it("uses the independently audited group and a conservative floor, never a model score", () => {
  expect(factConfidence(packet, audit)).toMatchObject({
    automatic: true,
    basis: "validated_sample",
    confidenceFloorBps: 9851,
  });
  expect(factConfidence(packet, { ...audit, trials: 148 }).automatic).toBe(false);
  expect(factConfidence(packet, { ...audit, trials: 149 }).automatic).toBe(true);
  expect(factConfidence(packet, null)).toMatchObject({
    automatic: false,
    confidenceFloorBps: null,
  });
  for (const data of [
    { ...audit, trials: 0 },
    { ...audit, failures: 1 },
    { ...audit, cohort: "other" },
    { score: 1 },
  ])
    expect(factConfidence(packet, data).automatic).toBe(false);
});
it("a changed workflow, source class, language or format needs its own audit", () => {
  for (const diff of [
    { language: "es" },
    { pipeline: "new" },
    { format: "compact" as const },
    { gate: { ...gate, authority: "reporting" as const } },
  ])
    expect(factConfidence({ ...packet, ...diff }, audit).automatic).toBe(false);
  for (const change of [
    { independent: false },
    { lowRisk: false },
    { authority: "other" as const },
  ])
    expect(factConfidence({ ...packet, gate: { ...gate, ...change } }, audit).automatic).toBe(
      false,
    );
});
it("never reports a made-up probability for a direct byline", () => {
  expect(factConfidence(credit.packet, null)).toEqual({
    automatic: true,
    confidenceFloorBps: null,
    basis: "exact_credit",
  });
  expect(
    factConfidence({ ...credit.packet, gate: { ...gate, authority: "other" } }, null).automatic,
  ).toBe(false);
});
