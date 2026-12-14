import { expect, it } from "vitest";
import { reviewInstagramTarget } from "../reviewInstagramTarget";
import { b, post } from "./fixture";
const account = { artistId: b, accountId: "456", handle: "@redpencil" };
const payload = {
  id: "125",
  shortCode: "XyznA",
  url: post.url,
  ownerId: "456",
  ownerUsername: "redpencil",
  caption: post.document,
  coauthorProducers: [{ username: "dayone" }],
  timestamp: "2000-01-01T00:00:00.000Z",
};
it("checks an exact current account and permalink using the existing question resolver", () => {
  const result = reviewInstagramTarget(account, post.url, payload);
  expect(result).toMatchObject({
    state: "lead",
    artistId: b,
    postId: "125",
    postedAt: payload.timestamp,
    caption: post.document,
    attribution: "shared_caption",
    url: post.url,
  });
  expect(result).not.toHaveProperty("raw");
  expect(result).not.toHaveProperty("runId");
  expect(result).not.toHaveProperty("speaker");
  expect(
    reviewInstagramTarget(account, post.url, { ...payload, coauthorProducers: [] }),
  ).toMatchObject({ state: "lead", attribution: "caption" });
});
it("blocks private, malformed, crossed, transferred, unrelated, future and reposted results", () => {
  for (const patch of [
    { ownerId: "123" },
    { id: 124 },
    { timestamp: "2098-02-01T00:00:00Z" },
    { isPrivate: true },
    { private: true },
    { isRetweet: true },
    { isRepost: true },
    { ownerUsername: "other" },
    { shortCode: "anoth" },
    { url: "https://www.instagram.com/p/Other/" },
    { error: "unavailable" },
    { caption: " " },
  ]) {
    expect(reviewInstagramTarget(account, post.url, { ...payload, ...patch })).toEqual({
      state: "review",
    });
  }
  for (const url of [
    "https://instagram.com.example/p/abc/",
    "https://instagram.com/redpencil/",
    "https://instagram.com/reel/Other/",
    "https://www.instagram.com/reel/XyznA/?x=1",
    null,
  ]) {
    expect(reviewInstagramTarget(account, url, payload)).toEqual({ state: "review" });
  }
  expect(
    reviewInstagramTarget({ ...account, handle: "explore" }, post.url, {
      ...payload,
      ownerUsername: "explore",
    }),
  ).toEqual({ state: "review" });
});
