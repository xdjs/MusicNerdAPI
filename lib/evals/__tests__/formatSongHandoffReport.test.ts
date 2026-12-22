import { expect, it } from "vitest";
import { formatSongHandoffReport } from "../formatSongHandoffReport";

const output = (leftover: number, headlines: string[], seconds = 10) => ({
  pages: 5,
  longestPage: 20000,
  leftoverPages: 2,
  leftover,
  leftoverChars: leftover * 900,
  leads: headlines.length,
  written: headlines.length,
  repeats: 0,
  stories: headlines.map(headline => ({ headline, url: "https://example.org/a" })),
  seconds,
});

it("lists each song, its new stories, the thresholds and the verdict", () => {
  const text = formatSongHandoffReport([
    { key: "low-lullaby", output: output(12, ["Low recorded in a bus shelter"]) },
    { key: "kygo-firestone", output: output(2, []) },
  ]).join("\n");
  expect(text).toContain("low-lullaby | 5 | 20000 | 12 (10800) | 1 | 0 | 1 | 10");
  expect(text).toContain("low-lullaby: Low recorded in a bus shelter (https://example.org/a)");
  expect(text).toContain("Songs with a new story: 1 of 2 (50%; bar 25%)");
  expect(text).toContain("Verdict: worth building. Run it from 12 leftover passages");
});

it("says a case that did not run, and never calls that run worth building", () => {
  const text = formatSongHandoffReport([
    { key: "low-lullaby", output: output(12, ["Low recorded in a bus shelter"]) },
    { key: "kygo-firestone", error: "search unavailable" },
  ]).join("\n");
  expect(text).toContain("kygo-firestone | not run: search unavailable");
  expect(text).toContain("Verdict: not worth building. 1 of 2 cases could not be run.");
});
