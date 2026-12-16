import { expect, it } from "vitest";
import { validateFactReview } from "../validateFactReview";
import { versionId, row } from "./fixture";
const url = "https://music.example/api/artist/fixture/stories/reviews";
const review = {
  versionId,
  eventCount: 1,
  action: "dispute",
  note: "Wrong session",
};
const send = (body: unknown, ct = "application/json") =>
  validateFactReview(
    new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "Content-Type": ct },
    }),
    row.artistId,
  );
it("rejects actor, score and replacement copy in review actions", async () => {
  expect(await send(review)).toEqual({
    method: "POST",
    value: { ...review, artistId: row.artistId },
  });
  for (const changes of [
    { artistId: row.artistId },
    { userId: versionId },
    { note: " " },
    { eventCount: -1 },
    { action: "publish" },
    { score: 100 },
    { admin: true },
    { text: "new" },
  ]) {
    expect(await send({ ...review, ...changes })).toMatchObject({ status: 400 });
  }
  expect(await send({ ...review, note: "x".repeat(8200) })).toMatchObject({ status: 413 });
  expect(await send(review, "text/plain")).toMatchObject({ status: 415 });
});
it("a private listing takes only bounded filters with unambiguous keys", async () => {
  const get = (q: string) => validateFactReview(new Request(url + "?" + q), row.artistId);
  expect(await get("view=flagged&limit=2")).toEqual({
    method: "GET",
    value: { artistId: row.artistId, view: "flagged", limit: 2 },
  });
  for (const q of [
    "userId=7",
    "artistId=none",
    "view=other",
    "limit=51",
    "limit=2&limit=3",
    "before=opaque",
    "limit=2.0",
  ])
    expect(await get(q)).toMatchObject({ status: 400 });
});
