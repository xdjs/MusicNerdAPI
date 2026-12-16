import { expect, it } from "vitest";
import { verifyEdition } from "../verifyEdition";
import { reviewDigest } from "../reviewDigest";
import { edition, source } from "./fixture";

const reviewed = { ...edition, reviewDigest: reviewDigest(edition) };

it("binds a shortened edition to its own reviewed text", () => {
  const slim = { ...edition, format: "compact" as const, body: "The singer kept the first take." };
  expect(verifyEdition({ ...slim, reviewDigest: reviewDigest(slim) }, source)?.card.text).toBe(
    slim.body,
  );
  expect(verifyEdition({ ...slim, reviewDigest: reviewed.reviewDigest }, source)).toBeNull();
});
it("scopes discovery independently of the track key that started a job", () => {
  const broader = {
    ...edition,
    kind: "discovery" as const,
    recordingId: null,
    ctaLabel: "Play",
    ctaUrl: "https://open.spotify.com/search/artist",
  };
  expect(
    verifyEdition({ ...broader, reviewDigest: reviewDigest(broader) }, source)?.card.scope,
  ).toBe("artist");
  const record = { ...broader, recordingId: edition.recordingId };
  expect(verifyEdition({ ...record, reviewDigest: reviewDigest(record) }, source)?.card.scope).toBe(
    "recording",
  );
});
it("returns the actual attribution, excluding a vault copy of a social post", () => {
  expect(verifyEdition(reviewed, source)?.card.source.attribution).toBe("page");
  const post = "https://www.instagram.com/p/example/";
  const moved = { ...edition, sourceUrl: post };
  expect(
    verifyEdition({ ...moved, reviewDigest: reviewDigest(moved) }, { ...source, url: post }),
  ).toBeNull();
});
