import { expect, it } from "vitest";
import { jobSongOf } from "@/lib/stories/generate/jobSongOf";

it("knows a job queued to research its track as a song, and nothing else", () => {
  expect(jobSongOf({ target: { track: "Bilongo", album: null }, about: "song" })).toBe(true);
  expect(jobSongOf({ target: { track: "Bilongo", album: null } })).toBe(false);
  expect(jobSongOf({ about: "album" })).toBe(false);
  expect(jobSongOf(null)).toBe(false);
});
