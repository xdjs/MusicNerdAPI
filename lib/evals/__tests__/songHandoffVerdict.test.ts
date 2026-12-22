import { expect, it } from "vitest";
import { songHandoffVerdict, SONG_HANDOFF_BARS } from "../songHandoffVerdict";

const row = (key: string, leftover: number, stories: number, seconds = 10, error?: string) => ({
  key,
  leftover,
  stories,
  seconds,
  ...(error ? { error } : {}),
});

it("is worth building when enough songs give a new story at an affordable wait", () => {
  const verdict = songHandoffVerdict([
    row("a", 14, 3, 27),
    row("b", 9, 1, 12),
    row("c", 3, 0, 2),
    row("d", 1, 0, 1),
  ]);
  expect(verdict).toMatchObject({ worthIt: true, cases: 4, withStories: 2, stories: 4 });
  expect(verdict.hitRate).toBe(0.5);
  // Seconds are counted over the songs where the hand-off ran, per story they produced.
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

it("is not worth building when few songs give anything, or the stories cost too long", () => {
  const few = songHandoffVerdict([row("a", 9, 1), ...["b", "c", "d", "e"].map(k => row(k, 4, 0))]);
  expect(few.hitRate).toBeLessThan(SONG_HANDOFF_BARS.hitRate);
  expect(few.worthIt).toBe(false);
  const slow = songHandoffVerdict([row("a", 9, 1, 200), row("b", 9, 1, 200)]);
  expect(slow.worthIt).toBe(false);
  expect(slow.reasons.join(" ")).toContain("seconds");
});

it("never calls a run with failed or missing cases worth it", () => {
  const verdict = songHandoffVerdict([row("a", 9, 2), row("b", 0, 0, 0, "search unavailable")]);
  expect(verdict).toMatchObject({ worthIt: false, errors: 1 });
  expect(songHandoffVerdict([]).worthIt).toBe(false);
});
