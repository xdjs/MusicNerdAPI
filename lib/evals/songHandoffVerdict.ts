/** One song's result as the verdict reads it. */
export type SongHandoffRow = {
  key: string;
  /** Passages the song's research read and set aside because they do not name the song. */
  leftover: number;
  /** New artist stories the hand-off produced: source-checked, and told nowhere yet. */
  stories: number;
  /** Seconds the hand-off added: choosing leads, writing and the source check. */
  seconds: number;
  /** Set when the case could not be run. */
  error?: string;
};

/**
 * The bars, set before the first run (Pete asked on 2026-12-21 for evals that say whether the
 * hand-off is worth building, and when). With few cases one run cannot settle a rate near the
 * middle, so there are two: at or above `worth` of songs giving a new story it is worth
 * building, below `not` it is not, and in between the run is inconclusive and needs more cases.
 * The threshold must keep nine stories in ten. Seconds are reported and do not decide: the
 * hand-off would join the artist run's own selection, not add a call.
 */
export const SONG_HANDOFF_BARS = { worth: 0.35, not: 0.15, storiesKept: 0.9 } as const;

const share = (part: number, whole: number) => (whole ? part / whole : 0);

/**
 * Whether handing a song's leftover passages to the artist's stories is worth building, and from
 * how many leftover passages it is worth running. Worth it: every case ran and the share of songs
 * with a new story is at or above the upper bar; under the lower bar it is not; between them
 * the run is inconclusive. When: of the leftover
 * counts that keep the bar's share of the stories, the highest, with the share of empty runs it
 * skips.
 *
 * @param rows - Every case of the run.
 * @returns The verdict, its numbers, each candidate threshold, and why it is not worth it.
 */
export function songHandoffVerdict(rows: SongHandoffRow[]) {
  const ran = rows.filter(r => !r.error);
  const stories = ran.reduce((sum, r) => sum + r.stories, 0);
  const withStories = ran.filter(r => r.stories > 0).length;
  const attempted = ran.filter(r => r.leftover > 0);
  const empty = attempted.filter(r => r.stories === 0);
  const hitRate = share(withStories, ran.length);
  const secondsPerStory = stories
    ? Math.round((attempted.reduce((sum, r) => sum + r.seconds, 0) / stories) * 10) / 10
    : null;
  const thresholds = [...new Set(attempted.map(r => r.leftover))]
    .sort((a, b) => a - b)
    .flatMap(count => [count, count + 1])
    .filter((count, i, all) => all.indexOf(count) === i)
    .map(leftover => ({
      leftover,
      storiesKept: share(
        attempted.filter(r => r.leftover >= leftover).reduce((sum, r) => sum + r.stories, 0),
        stories,
      ),
      emptyRunsSkipped: share(empty.filter(r => r.leftover < leftover).length, empty.length),
    }));
  const threshold = stories
    ? (thresholds.filter(t => t.storiesKept >= SONG_HANDOFF_BARS.storiesKept).at(-1) ?? null)
    : null;
  const errors = rows.length - ran.length;
  const count = `${withStories} of ${ran.length} songs gave a new story`;
  const reasons = [
    ...(rows.length ? [] : ["No cases ran."]),
    ...(errors ? [`${errors} of ${rows.length} cases could not be run.`] : []),
  ];
  const verdict: "worth" | "not" | "inconclusive" | "invalid" = reasons.length
    ? "invalid"
    : hitRate >= SONG_HANDOFF_BARS.worth
      ? "worth"
      : hitRate < SONG_HANDOFF_BARS.not
        ? "not"
        : "inconclusive";
  if (verdict === "not") reasons.push(`${count}; below ${SONG_HANDOFF_BARS.not * 100}%.`);
  if (verdict === "inconclusive")
    reasons.push(
      `${count}; between ${SONG_HANDOFF_BARS.not * 100}% and ${SONG_HANDOFF_BARS.worth * 100}%, too few cases to say.`,
    );
  return {
    verdict,
    worthIt: verdict === "worth",
    cases: rows.length,
    errors,
    withStories,
    stories,
    hitRate,
    secondsPerStory,
    thresholds,
    threshold,
    reasons,
  };
}
