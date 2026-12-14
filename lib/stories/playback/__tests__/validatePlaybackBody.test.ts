import { expect, it } from "vitest";
import { NextResponse } from "next/server";
import { validatePlaybackBody } from "../validatePlaybackBody";

const artist = { provider: "musicnerd", id: "11111111-1111-4111-8111-111111111111" };
const track = { provider: "apple", id: "123" };
const body = (v: unknown, type = "application/json") =>
  validatePlaybackBody(
    new Request("https://api.example/api/stories/playback", {
      method: "POST",
      headers: { "Content-Type": type },
      body: typeof v === "string" ? v : JSON.stringify(v),
    }),
  );

it("sets sensible artist and recording defaults without using a title", async () => {
  expect(await body({ artist })).toMatchObject({
    artist,
    kinds: ["artist", "discovery"],
    discovery: "artist",
    format: "standard",
    limit: 3,
    seen: [],
    requireImage: false,
  });
  expect(await body({ track })).toMatchObject({
    track,
    kinds: ["track", "artist", "discovery"],
    fallback: "none",
    discovery: "direct",
  });
  expect(
    await body(
      {
        artist: { provider: "spotify", id: "a".repeat(22) },
        track: { provider: "deezer", id: "879" },
        kinds: ["album"],
        limit: 9,
        format: "compact",
        fallback: "artist",
      },
      "application/json; charset=utf-8",
    ),
  ).toMatchObject({ format: "compact", limit: 9 });
});

it("rejects forged identity, ambiguous IDs, unseen fields and nonsensical options", async () => {
  for (const input of [
    {},
    "null",
    "[",
    "[]",
    { artist: { ...artist, id: "TK" } },
    { artist: { ...artist, verified: true } },
    { artist, accountId: artist.id },
    { artist, recordingId: artist.id },
    { artist, track: "a" },
    { artist, track: { ...track, title: "a" } },
    { track: { provider: "spotify", id: "apple:song:1" } },
    { track: { provider: "musicnerd", id: artist.id } },
    ...["0", " 12", "001", "-1", "1.3", "1e1", "23\n", "2".repeat(21), 12].map(id => ({
      track: { ...track, id },
    })),
    { track, kinds: [] },
    { artist, kinds: ["track"] },
    { artist, kinds: ["album"] },
    { artist, discovery: "direct" },
    { artist, fallback: "artist" },
    { track, kinds: ["artist", "artist"] },
    { track, kinds: ["support"] },
    { track, limit: 10 },
    { track, limit: 0 },
    { track, limit: 2.5 },
    { artist, seen: [artist.id, artist.id] },
    { artist, seen: Array(51).fill(artist.id) },
    { artist, requireImage: 1 },
    { track, format: "truncate" },
  ]) {
    const res = await body(input);
    expect(res, JSON.stringify(input)).toBeInstanceOf(NextResponse);
    if (res instanceof NextResponse) {
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toContain("no-store");
    }
  }
});
it("bounds the actual stream, including UTF-8, and checks the content type", async () => {
  expect(await body("🎧".repeat(2049))).toMatchObject({ status: 413 });
  expect(await body({ track }, "text/plain")).toMatchObject({ status: 415 });
  expect(
    await validatePlaybackBody(
      new Request("https://example.org", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: new Uint8Array([255]),
      }),
    ),
  ).toMatchObject({ status: 400 });
});
