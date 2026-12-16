import { expect, it } from "vitest";
import { nextResearchStep } from "../nextResearchStep";
import { brief, b } from "./fixture";

const question = { ...brief, evidence: [] };
const now = new Date("2026-12-01T03:00:00Z");
const earlier = "2026-12-01T02:50:00Z";
const exa = "2026-12-01T03:05:00Z";
const tavily_advanced = "2026-12-01T03:03:00Z";
const prices = { exa: 7000, tavily_advanced: 16000, instagram_history: 28000 };
const plan = {
  kind: "track",
  scopes: { instagram: { artistId: b, handle: "redpencil", accountId: "98765" } },
  targetWindow: "historical",
  allowHistory: true,
  prices,
  remainingMicros: 40000,
  receipts: [],
};
const fallback = { exa, onExaLimit: "tavily_advanced" };
const choose = (searchCooldowns: unknown, extra = {}, view: unknown = question) =>
  nextResearchStep(view, { ...plan, ...extra, searchCooldowns }, now);
const exaKey = nextResearchStep(question, plan, now).key;
const miss = { key: exaKey, outcome: "miss", until: exa };
const tavily = nextResearchStep(question, { ...plan, receipts: [miss] }, now);
const limit = { action: "defer", key: exaKey, until: exa, maxMicros: 0, units: 0 };

it("defers by default without treating a throttle as a completed search or an invitation to crawl", () => {
  expect(choose({ exa })).toEqual(limit);
  expect(choose({ exa, tavily_advanced })).toEqual(limit);
  expect(choose({ exa: earlier })).toEqual(nextResearchStep(question, plan, now));
  expect(choose({ exa: now.toISOString() }).action).toBe("exa");
  expect(choose({ exa }, {}, brief).action).toBe("check_stored");
  expect(choose({ exa }, {}, { state: "covered" }).action).toBe("reuse");
  expect(choose({ exa }, {}, { state: "identity", reason: "conflict" }).action).toBe(
    "review_identity",
  );
});

it("allows only an explicit fallback with the usual budget, receipt key and question", () => {
  expect(tavily.action).toBe("tavily_advanced");
  expect(choose(fallback)).toEqual(tavily);
  expect(choose(fallback, { remainingMicros: 15999 })).toEqual({
    action: "budget",
    key: tavily.key,
    maxMicros: 0,
    units: 0,
  });
  expect(choose(fallback, { receipts: [{ ...miss, key: tavily.key }] })).toEqual(limit);
  expect(choose({ ...fallback, tavily_advanced })).toEqual({
    ...limit,
    key: tavily.key,
    until: tavily_advanced,
  });
  expect(choose({ ...fallback, tavily_advanced: "2026-12-01T03:10:00Z" })).toEqual(limit);
  expect(choose({ tavily_advanced }, { receipts: [miss] })).toEqual({
    ...limit,
    key: tavily.key,
    until: tavily_advanced,
  });
});

it("holds unconfirmed spend or unseen results on either arm even after a limit", () => {
  for (const key of [exaKey, tavily.key]) {
    for (const outcome of ["unknown", "pending", "review"]) {
      for (const until of [earlier, exa]) {
        expect(choose(fallback, { receipts: [{ key, outcome, until }] })).toEqual({
          action: outcome === "pending" && until === exa ? "wait" : "inspect",
          key,
          maxMicros: 0,
          units: 0,
        });
      }
    }
  }
});

it("rejects malformed cooldowns, implicit provider removal and invented fallback routes", () => {
  for (const malformed of [
    { exa: "soon" },
    { basic: earlier },
    { exa, onExaLimit: "instagram_history" },
    null,
  ]) {
    expect(choose(malformed).action).toBe("review_policy");
  }
  for (const trimmed of [{ exa: 7000 }, { tavily_advanced: 16000 }]) {
    expect(choose(fallback, { prices: trimmed }).action).toBe("review_policy");
  }
});
