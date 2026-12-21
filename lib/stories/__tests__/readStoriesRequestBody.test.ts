import { expect, it } from "vitest";
import { readStoriesRequestBody } from "@/lib/stories/readStoriesRequestBody";

const ISRC = "USABC2600001";
const read = (body?: unknown) =>
  readStoriesRequestBody(
    new Request("https://api.example/x", {
      method: "POST",
      body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
const none = { track: null, album: null, song: null, isrc: null, aboutSong: false, then: null };

it("reads no body as the artist", async () => {
  expect(await read()).toEqual(none);
  expect(await read("  ")).toEqual(none);
});

it("reads what the generate route reads, by its rules", async () => {
  expect(await read({ album: " Record " })).toEqual({ ...none, album: "Record" });
  expect(await read({ track: "Song", isrc: ISRC, about: "song" })).toEqual({
    ...none,
    track: "Song",
    isrc: ISRC,
    aboutSong: true,
  });
  for (const bad of [{ extra: 1 }, { isrc: "nope" }, { about: "song" }, "[1]", "not json"])
    expect(await read(bad)).toBeNull();
});

it('reads then: "artist" beside a song, and nothing else as then', async () => {
  expect(await read({ track: "Song", isrc: ISRC, then: "artist" })).toEqual({
    ...none,
    track: "Song",
    isrc: ISRC,
    then: "artist",
  });
  for (const bad of [
    { then: "artist" },
    { album: "Record", then: "artist" },
    { track: "Song", isrc: ISRC, then: "album" },
    { track: "Song", isrc: ISRC, then: null },
  ])
    expect(await read(bad)).toBeNull();
});
