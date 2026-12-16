import { expect, it } from "vitest";
import { brief, b, r, a, post } from "./fixture";
import { available, blank, decide, tried } from "./nextResearchStepFixture";

it("reviews recording credits before buying a lead, never exposing a private crosswalk or charging per role", () => {
  const role = { creditedAs: "Z", role: "producer", sourceUrl: "https://label.example/path" };
  const data = { ...blank, credits: [role] };
  const first = decide(data);
  expect(first).toMatchObject({ action: "check_credits", maxMicros: 0, units: 0 });
  expect(first.query).toBeUndefined();
  const config = { ...available, receipts: [tried(first.key)] };
  expect(decide(data, config).action).toBe("youtube_uploads");
  expect(decide({ ...data, credits: [role, { ...role, role: "writer" }] }, config).action).toBe(
    "check_credits",
  );
  expect(decide(data, { ...available, kind: "artist" }).action).toBe("youtube_uploads");
  expect(decide({ ...brief, credits: [role] }).action).toBe("check_stored");
  expect(decide({ ...data, credits: [{ ...role, role: "primary" }] }).action).toBe("review_policy");
});
it("reads a listed track original once, ahead of the next paid search, for the same artist and recording only", () => {
  const targetUrl = "https://dayone.bandcamp.com/track/turn-again";
  const page = "https://dayone.bandcamp.com/album/rooms";
  const album = {
    artistId: a,
    recordingId: r,
    verifiedAlbum: page,
    resolvedUrl: page,
    links: [targetUrl],
  };
  const config = { ...available, targetWindow: "historical", album };
  const step = decide(blank, config);
  expect(step).toMatchObject({ action: "read_original", units: 1, maxMicros: 0, targetUrl });
  expect(decide(blank, { ...config, receipts: [tried(step.key)] }).action).toBe("exa");
  expect(decide(blank, { ...config, album: { ...album, artistId: r } }).action).toBe(
    "review_policy",
  );
  expect(decide(brief, config).action).toBe("check_stored");
  expect(decide(blank, { ...config, kind: "artist" }).action).toBe("exa");
});

it("keeps the fallback search independent of co-billing and scopes it to one artist", () => {
  const policy = { ...available, kind: "artist", targetWindow: "unknown" };
  const one = decide(blank, policy);
  expect(one.action).toBe("exa");
  expect(one.query).toContain("Day One");
  expect(one.query).not.toContain("Red Pencil");
  const other = {
    ...blank,
    target: { ...blank.target, artists: [blank.target.artists[0]], recording: null, release: null },
  };
  const solo = decide(other, { ...policy, scopes: {} });
  expect(solo.key).toEqual(one.key);
  const second = { ...policy, focusArtistId: b };
  expect(decide(blank, second).query).toContain("Red Pencil");
  expect(decide(blank, second).query).not.toContain("Day One");
  expect(decide(blank, second).key).not.toBe(one.key);
  expect(decide(blank, { ...second, focusArtistId: r }).action).toBe("review_policy");
  expect(decide(blank, { ...available, focusArtistId: a }).action).toBe("review_policy");
  expect(decide(blank, { ...second, targetWindow: "recent" }).action).toBe("instagram_profile");
  expect(decide(blank, { ...policy, permalink: post.url }).action).toBe("review_policy");
  const bOnly = { ...brief, evidence: [{ ...brief.evidence[0], index: 1 }] };
  expect(decide(bOnly, policy).action).toBe("exa");
  expect(decide(bOnly, second).action).toBe("check_stored");
  expect(
    decide({ ...blank, discovery: "artist" }, { ...second, kind: "discovery" }).query,
  ).not.toContain("Day One");
});
