import { expect, it } from "vitest";
import { brief, b, r, post } from "./fixture";
import { available, blank, decide, tried } from "./nextResearchStepFixture";

it("cannot start work on a covered request, unresolved identity, invalid rates or cross-artist handles", () => {
  expect(decide({ state: "covered" }).action).toBe("reuse");
  expect(decide({ state: "identity", reason: "conflict" }).action).toBe("review_identity");
  expect(decide({ ...brief, missing: ["artist"] }).action).toBe("reuse");
  for (const patch of [
    { remainingMicros: -10 },
    { prices: { exa: -10 } },
    { prices: { exa: 0 } },
    { receipts: [{ key: "stale", outcome: "miss" }] },
    { prices: { freeSearch: 2 } },
    { scopes: { instagram: { ...available.scopes.instagram, artistId: r } } },
  ]) {
    expect(decide(blank, { ...available, ...patch }).action).toBe("review_policy");
  }
  expect(decide({ ...blank, missing: ["artist"], blocked: ["track"] }).action).toBe(
    "review_identity",
  );
});
it("reuses a current source before discovery, and a revision breaks a negative result", () => {
  const step = decide(brief);
  expect(step).toMatchObject({ action: "check_stored", maxMicros: 0 });
  const config = { ...available, receipts: [tried(step.key)] };
  expect(decide(brief, config).action).toBe("youtube_uploads");
  const changed = {
    ...brief,
    evidence: brief.evidence.map(e => (e.id === post.id ? { ...e, revision: "e".repeat(64) } : e)),
  };
  expect(decide(changed, config).action).toBe("check_stored");
  expect(decide(brief, { ...config, receipts: [tried(step.key, "pending")] }).action).toBe("wait");
});
it("checks the uploads list, then previews a verified profile once before searching", () => {
  const y = decide(blank);
  expect(y).toMatchObject({ action: "youtube_uploads", maxMicros: 0, units: 1 });
  const ig = decide(blank, { ...available, receipts: [tried(y.key)] });
  expect(ig).toMatchObject({ action: "instagram_profile", maxMicros: 2600 });
  const receipts = [tried(y.key), tried(ig.key)];
  const exa = decide(blank, { ...available, receipts });
  expect(exa).toMatchObject({ action: "exa", maxMicros: 7000 });
  expect(exa.query).toContain("Turn Again");
  expect(exa.query).toContain("Red Pencil");
  const tavily = decide(blank, { ...available, receipts: [...receipts, tried(exa.key)] });
  expect(tavily).toMatchObject({ action: "tavily_advanced", maxMicros: 16000 });
  expect(tavily.query).not.toBe(exa.query);
  expect(
    decide(blank, { ...available, receipts: [...receipts, tried(exa.key), tried(tavily.key)] })
      .action,
  ).toBe("stop");
});
it("deduplicates across song contexts for recent windows but keeps separate track searches", () => {
  const different = {
    ...blank,
    target: { ...blank.target, recording: { id: b, title: "Between Shifts" } },
  };
  const profile = { ...available, scopes: { instagram: available.scopes.instagram } };
  expect(decide(blank, profile).key).toBe(decide(different, profile).key);
  const web = { ...available, scopes: {} };
  expect(decide(blank, web).key).not.toBe(decide(different, web).key);
  expect(decide(blank, web).key).toBe(
    decide(
      { ...blank, target: { ...blank.target, artists: [...blank.target.artists].reverse() } },
      web,
    ).key,
  );
  const renamed = {
    ...profile,
    scopes: { instagram: { ...profile.scopes.instagram, handle: "renamed" } },
  };
  expect(decide(blank, profile).key).not.toBe(decide(blank, renamed).key);
});
it("never silently retries an unknown result or triggers a spend on an expired in-flight lock", () => {
  const c = { ...available, scopes: {} };
  const step = decide(blank, c);
  for (const outcome of ["pending", "unknown", "review"]) {
    expect(
      decide(blank, { ...c, receipts: [tried(step.key, outcome, "2026-01-01T01:00:00Z")] }).action,
    ).toBe("inspect");
  }
  expect(
    decide(blank, { ...c, receipts: [tried(step.key, "miss", "2026-01-01T01:00:00Z")] }).action,
  ).toBe("exa");
  expect(
    decide(blank, { ...c, receipts: [tried(step.key, "miss"), tried(step.key, "pending")] }).action,
  ).toBe("review_policy");
  expect(decide(blank, { ...c, remainingMicros: 6999 }).action).toBe("budget");
});
