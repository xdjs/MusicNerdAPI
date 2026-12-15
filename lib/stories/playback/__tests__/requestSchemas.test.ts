import { expect, it } from "vitest";
import { playbackSchema } from "../schemas";

const artist = { provider: "musicnerd", id: "11111111-1111-4111-8111-111111111111" };
const track = { provider: "apple", id: "123" };
it("preserves typed service identities in the internal researcher", () => {
  expect(playbackSchema.parse({ artist })).toMatchObject({
    artist,
    discovery: "artist",
    kinds: ["artist", "discovery"],
  });
  expect(playbackSchema.parse({ track })).toMatchObject({
    track,
    discovery: "direct",
    kinds: ["track", "artist", "discovery"],
    format: "standard",
    limit: 3,
    seen: [],
  });
  expect(
    playbackSchema.parse({
      artist: { provider: "spotify", id: "a".repeat(22) },
      track: { provider: "deezer", id: "123" },
      kinds: ["album"],
      format: "compact",
      limit: 9,
    }),
  ).toMatchObject({ limit: 9, format: "compact" });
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
    expect(playbackSchema.safeParse(input).success, JSON.stringify(input)).toBe(false);
  }
});
