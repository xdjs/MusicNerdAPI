import { expect, it } from "vitest";
import { songHandoffVerdict } from "../songHandoffVerdict";

const row = (key: string, leftover: number, stories: number, seconds = 10, error?: string) => ({
  key,
  leftover,
  stories,
  seconds,
  ...(error ? { error } : {}),
});

it("is worth building when enough songs give a new story", () => {
  const verdict = songHandoffVerdict([
    row("a", 14, 3, 27),
    row("b", 9, 1, 12),
    row("c", 3, 0, 2),
    row("d", 1, 0, 1),
  ]);
  expect(verdict).toMatchObject({ verdict: "worth", worthIt: true, cases: 4, withStories: 2 });
  expect(verdict.hitRate).toBe(0.5);
  // Seconds are reported over the songs where the hand-off ran, per story; they do not decide.
  expect(verdict.secondsPerStory).toBe(10.5);
});

it("says when: the highest leftover count that keeps nearly every story, and what it skips", () => {
  const verdict = songHandoffVerdict([
    row("a", 14, 3),
    row("b", 9, 1),
    row("c", 6, 0),
    row("d", 3, 0),
    row("e", 1, 0),
  ]);
  // From 9 leftover passages up, every story is kept and all three empty runs are skipped.
  expect(verdict.threshold).toEqual({ leftover: 9, storiesKept: 1, emptyRunsSkipped: 1 });
  expect(verdict.thresholds.find(t => t.leftover === 4)).toEqual({
    leftover: 4,
    storiesKept: 1,
    emptyRunsSkipped: 2 / 3,
  });
});

it("is not worth building when hardly any song gives a story", () => {
  const rows = [row("a", 9, 1), ...Array.from({ length: 9 }, (_, i) => row("z" + i, 4, 0))];
  expect(songHandoffVerdict(rows)).toMatchObject({ verdict: "not", worthIt: false, hitRate: 0.1 });
});

it("is inconclusive between the bars: too few cases to say", () => {
  const rows = [row("a", 9, 1), ...["b", "c", "d"].map(k => row(k, 4, 0))];
  const verdict = songHandoffVerdict(rows);
  expect(verdict).toMatchObject({ verdict: "inconclusive", worthIt: false, hitRate: 0.25 });
  expect(verdict.reasons.join(" ")).toContain("too few cases");
});

it("never reads a run with failed or missing cases as an answer", () => {
  const verdict = songHandoffVerdict([row("a", 9, 2), row("b", 0, 0, 0, "search unavailable")]);
  expect(verdict).toMatchObject({ verdict: "invalid", worthIt: false, errors: 1 });
  expect(songHandoffVerdict([]).verdict).toBe("invalid");
});
