import { expect, it } from "vitest";
import { NextResponse } from "next/server";
import { validateStoriesQuery } from "../validateStoriesQuery";
import { a, b, recordingId, releaseId } from "../../playback/__tests__/selectPlaybackFixture";

const read = (s: string) => validateStoriesQuery(new URLSearchParams(s));
it("keeps a blank title absent, normalizes whitespace and preserves unbounded legacy defaults", () => {
  expect(read("track=++&album=+Rooms+")).toMatchObject({
    track: null,
    album: "Rooms",
    format: "standard",
    discovery: "artist",
    seen: [],
  });
  expect(read("")).not.toHaveProperty("limit");
  expect(read("track=One")).not.toHaveProperty("fallback");
});
it("accepts Music Nerd and tagged service IDs and keeps Spotify case", () => {
  expect(
    read("recordingId=" + recordingId.toUpperCase() + "&releaseId=" + releaseId),
  ).toMatchObject({
    recordingId,
    releaseId,
    discovery: "direct",
    kinds: ["track", "artist", "discovery"],
    limit: 3,
    fallback: "none",
  });
  const spotify = "aB".repeat(11);
  for (const [provider, id] of [
    ["apple", "123"],
    ["deezer", "123"],
    ["spotify", spotify],
  ]) {
    expect(
      read(
        provider +
          "Track=" +
          id +
          "&track=%20&fallback=artist&includeCredit=true&requireImage=false&format=compact&limit=9&kinds=track,support&seen=" +
          a +
          "," +
          b,
      ),
    ).toMatchObject({
      provider: { provider, id },
      fallback: "artist",
      includeCredit: true,
      requireImage: false,
      format: "compact",
      limit: 9,
      kinds: ["track", "support"],
      seen: [a, b],
    });
  }
});
const ids = Array.from({ length: 51 }, (_, n) => a.slice(0, -3) + String(n).padStart(3, "0"));
it("accepts exactly 50 IDs", () => {
  expect(read("seen=" + ids.slice(0, 50).join(","))).toMatchObject({ seen: ids.slice(0, 50) });
});
it.each([
  "track=" + "s".repeat(201),
  "album=1&album=1",
  "appleTrack=01",
  "deezerTrack=0",
  "appleTrack=" + "1".repeat(21),
  "spotifyTrack=" + "a".repeat(21) + "!",
  "appleTrack=1&deezerTrack=1",
  "track=test&appleTrack=1",
  "recordingId=" + a + "&album=one",
  "releaseId=" + b,
  "appleTrack=1&releaseId=" + b,
  "appleTrack=1&recordingId=" + a,
  "recordingId=1",
  "kinds=",
  "kinds=artist,artist",
  "kinds=track,,artist",
  "kinds=video",
  "discovery=direct",
  "includeCredit=true",
  "includeCredit=true&appleTrack=1&kinds=artist",
  "seen=" + a + "," + a.toUpperCase(),
  "seen=" + ids.join(","),
  "seen=bad",
  "format=short",
  "fallback=all",
  "requireImage=0",
  "requireImage=true&requireImage=false",
  "limit=01",
  "limit=0",
  "limit=10",
  "limit=2.5",
  "trackId=123",
  "track=Sneaky%00",
])("returns a no-store 400 for %s", query => {
  const response = read(query);
  expect(response).toBeInstanceOf(NextResponse);
  if (response instanceof NextResponse) {
    expect(response.status).toBe(400);
    expect(response.headers.get("cache-control")).toBe("no-store");
  }
});
it.each([
  "groupBy=title",
  "groupBy=scope&groupBy=scope",
  "groupBy=scope&fallback=artist",
  "groupBy=scope&kinds=support",
  "appleTrack=22&appleArtist=1",
])("rejects ambiguous grouping or identity %s", query => {
  expect(read(query)).toBeInstanceOf(NextResponse);
});
