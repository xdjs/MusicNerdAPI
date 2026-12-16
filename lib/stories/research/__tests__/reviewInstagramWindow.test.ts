import { expect, it } from "vitest";
import { reviewInstagramWindow } from "../reviewInstagramWindow";
import { a } from "./fixture";

import { link, entry, profile, now } from "./reviewInstagramWindowFixture";

it("returns bounded review leads, no copied payload, checkpoint, venue or artist assertion", () => {
  const result = reviewInstagramWindow(link, profile, now);
  expect(result.state).toBe("partial");
  if (result.state !== "partial") throw Error();
  expect(result.leads).toEqual([
    {
      artistId: a,
      postId: entry.id,
      accountId: link.accountId,
      url: entry.url,
      caption: entry.caption,
      postedAt: entry.timestamp,
      attribution: "account",
      locationHint: { name: "Half Steps", platformId: "654" },
      pinned: true,
    },
  ]);
  expect(result.foreign).toBe(0);
  for (const word of [
    "raw",
    "latitude",
    "musicInfo",
    "clothing",
    "coveredThrough",
    "isOwnPost",
    "_musicnerdTranscript",
  ])
    expect(JSON.stringify(result)).not.toContain(word);
});
it("discards renamed, recycled, incomplete and private account matches", () => {
  for (const patch of [
    { username: "other" },
    { id: "123" },
    { private: true },
    { private: undefined },
    { latestPosts: {} },
    { latestPosts: Array(51).fill(entry) },
    { error: "blocked" },
  ])
    expect(reviewInstagramWindow(link, { ...profile, ...patch }, now)).toEqual({ state: "review" });
  expect(reviewInstagramWindow({ handle: "dayone" }, profile, now)).toEqual({ state: "review" });
  expect(reviewInstagramWindow(link, profile, new Date("bad"))).toEqual({ state: "review" });
});
