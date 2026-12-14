import { expect, it } from "vitest";
import { planFirstPlay } from "../planFirstPlay";
import { brief, r } from "./fixture";
const budget = { spentMicros: 0, paidRequests: 0 };
const cfg = {
  kind: "track",
  targetWindow: "unknown",
  scopes: {},
  prices: { exa: 7000, tavily_advanced: 16000 },
  receipts: [],
  remainingMicros: 500000,
};
const blank = { ...brief, evidence: [] };
it("uses one recording question across contexts and inspects the library first", () => {
  const step = planFirstPlay(brief, cfg, budget);
  expect(step).toMatchObject({ recordingId: r, next: { action: "check_stored", maxMicros: 0 } });
  expect(planFirstPlay({ ...blank, discovery: "artist" }, cfg, budget)).toMatchObject({
    recordingId: r,
    next: { action: "exa", maxMicros: 7000 },
  });
  expect(planFirstPlay(blank, { ...cfg, prices: { exa: 30001 } }, budget)).toBeNull();
});
it("won't spend on a conflict, an inventory hit, an open receipt, or repeated paid attempts", () => {
  for (const view of [
    { state: "covered" },
    { state: "identity", reason: "conflict" },
    { ...blank, missing: ["artist"] },
    { ...blank, target: { ...blank.target, recording: null } },
  ]) {
    expect(planFirstPlay(view, cfg, budget)).toBeNull();
  }
  for (const policy of [
    { kind: "artist" },
    { allowHistory: true },
    { remainingMicros: 0 },
    { unknown: true },
  ]) {
    expect(planFirstPlay(blank, { ...cfg, ...policy }, budget)).toBeNull();
  }
  for (const cost of [
    { paidRequests: 2 },
    { spentMicros: 23001 },
    { spentMicros: -1 },
    { spentMicros: 29000, paidRequests: 1 },
  ]) {
    expect(planFirstPlay(blank, cfg, { ...budget, ...cost })).toBeNull();
  }
  const initial = planFirstPlay(blank, cfg, budget);
  for (const outcome of ["unknown", "pending", "review"]) {
    const receipts = [{ outcome, key: initial?.next.key, until: "2099-01-01T00:00:00Z" }];
    expect(planFirstPlay(blank, { ...cfg, receipts }, budget)).toBeNull();
  }
  expect(planFirstPlay(brief, cfg, { ...budget, paidRequests: 2 })?.next.action).toBe(
    "check_stored",
  );
});
