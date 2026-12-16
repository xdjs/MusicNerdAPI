import { expect, it } from "vitest";
import { reviewInstagramWindow } from "../reviewInstagramWindow";

import { link, entry, profile, now } from "./reviewInstagramWindowFixture";

it("keeps coauthors separate and skips invalid posts independently", () => {
  const shared = { ...entry, coauthorProducers: [{ id: "123", username: "person" }] };
  const foreign = {
    ...shared,
    id: "66",
    url: "https://www.instagram.com/p/post002/",
    shortCode: "post002",
    ownerUsername: "another",
    ownerId: "66",
  };
  const invalid = [
    { error: "post" },
    null,
    { ...entry, id: 1e21 },
    { ...entry, url: "javascript:x" },
    { ...entry, shortCode: "bad" },
    { ...entry, isRepost: true },
    { ...entry, isPrivate: true },
    { ...entry, private: true },
    { ...entry, timestamp: "2099-01-02T20:00:00Z" },
    { ...entry, caption: " " },
    { ...entry, ownerId: "22" },
    { ...entry, ownerUsername: "other" },
    { ...entry, coauthorProducers: "?" },
  ];
  const result = reviewInstagramWindow(
    link,
    { ...profile, latestPosts: [...invalid, shared, foreign, shared] },
    now,
  );
  if (result.state !== "partial") throw Error();
  expect(result.leads).toHaveLength(1);
  expect(result.leads[0].attribution).toBe("joint");
  expect(result.foreign).toBe(1);
  expect(result.dropped).toBe(invalid.length + 1);
});
it("preserves a place hint without rounding a large id and withholds conflicting versions", () => {
  const noId = { ...entry, locationId: 9007199254740992 };
  const result = reviewInstagramWindow(link, { ...profile, latestPosts: [noId] }, now);
  if (result.state !== "partial") throw Error();
  expect(result.leads[0].locationHint).toEqual({ name: "Half Steps", platformId: null });
  const conflict = reviewInstagramWindow(
    link,
    { ...profile, latestPosts: [entry, { ...entry, caption: "changed" }, entry] },
    now,
  );
  if (conflict.state !== "partial") throw Error();
  expect(conflict.leads).toHaveLength(0);
});
