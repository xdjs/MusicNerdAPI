import { expect, it } from "vitest";
import { brief, a, post } from "./fixture";
import { available, blank, decide, tried } from "./nextResearchStepFixture";

it("does not request a recent window on an old release, or a history without a separate grant", () => {
  const old = { ...available, targetWindow: "historical" };
  const one = decide(blank, old);
  expect(one.action).toBe("exa");
  const two = decide(blank, { ...old, receipts: [tried(one.key)] });
  const complete = { ...old, receipts: [tried(one.key), tried(two.key)] };
  expect(decide(blank, complete).action).toBe("stop");
  const last = decide(blank, { ...complete, allowHistory: true });
  expect(last).toMatchObject({ action: "instagram_history", maxMicros: 28000 });
  expect(decide(blank, { ...complete, allowHistory: true, remainingMicros: 27999 }).action).toBe(
    "budget",
  );
  expect(
    decide(blank, {
      ...complete,
      allowHistory: true,
      receipts: [...complete.receipts, tried(last.key)],
    }).action,
  ).toBe("stop");
});
it("won't schedule an artist fallback again because a recording question is open", () => {
  const config = { ...available, kind: "artist", prices: {}, scopes: {} };
  const ready = decide(brief, config);
  expect(ready.action).toBe("check_stored");
  expect(decide(blank, config).action).toBe("stop");
  expect(
    decide(blank, {
      ...available,
      prices: {},
      scopes: { youtube: { ...available.scopes.youtube, quotaUnits: 0 } },
    }).action,
  ).toBe("stop");
});
it("requests identity review instead of a title-only search for same-title recordings", () => {
  const target = {
    ...brief.target,
    artists: [{ ...brief.target.artists[0], recordingConflict: true }, brief.target.artists[1]],
  };
  expect(decide({ ...blank, target }).action).toBe("review_identity");
  expect(decide({ ...brief, target, evidence: [brief.evidence[0]] }).action).toBe("check_stored");
  expect(decide({ ...blank, target }, { ...available, kind: "artist" }).action).toBe(
    "youtube_uploads",
  );
});
it("can plan one known Instagram original ahead of broad searches in a historical window", () => {
  const config = {
    ...available,
    prices: { ...available.prices, instagram_post: 10000 },
    targetWindow: "historical",
    permalink: post.url,
  };
  const step = decide(blank, config);
  expect(step).toMatchObject({
    action: "instagram_post",
    maxMicros: 10000,
    units: 1,
    targetUrl: post.url,
  });
  expect(decide(brief, config).action).toBe("check_stored");
  expect(
    decide(
      { ...brief, evidence: [brief.evidence[0]] },
      {
        ...config,
        receipts: [tried(decide({ ...brief, evidence: [brief.evidence[0]] }, config).key)],
      },
    ).action,
  ).toBe("exa");
  expect(decide(blank, { ...config, kind: "artist", receipts: [tried(step.key)] }).action).toBe(
    "exa",
  );
  const profile = { ...config, kind: "artist", receipts: [tried(step.key)] };
  expect(decide(blank, profile).query).toContain("Red Pencil");
  expect(decide(blank, { ...profile, focusArtistId: a }).action).toBe("review_policy");
  for (const patch of [
    { scopes: {} },
    { permalink: "https://www.instagram.com/redpencil/" },
    { permalink: "https://instagram.com.example/p/Foo/" },
    { permalink: post.url + "?a=1" },
    { prices: { exa: 7000 } },
  ]) {
    expect(decide(blank, { ...config, ...patch }).action).toBe("review_policy");
  }
});
