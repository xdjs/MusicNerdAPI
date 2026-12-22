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
 * hand-off is worth building, and when). A quarter of songs giving at least one new story makes
 * it worth a change to the job; a story may cost up to 45 seconds of model time; and the
 * threshold must keep nine stories in ten.
 */
export const SONG_HANDOFF_BARS = { hitRate: 0.25, secondsPerStory: 45, storiesKept: 0.9 } as const;

const share = (part: number, whole: number) => (whole ? part / whole : 0);

/**
 * Whether handing a song's leftover passages to the artist's stories is worth building, and from
 * how many leftover passages it is worth running. Worth it: every case ran, the share of songs
 * with a new story meets the bar, and so does the time a story costs. When: of the leftover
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
  const reasons = [
    ...(rows.length ? [] : ["No cases ran."]),
    ...(errors ? [`${errors} of ${rows.length} cases could not be run.`] : []),
    ...(hitRate < SONG_HANDOFF_BARS.hitRate
      ? [
          `${withStories} of ${ran.length} songs gave a new story; the bar is ${SONG_HANDOFF_BARS.hitRate * 100}%.`,
        ]
      : []),
    ...(secondsPerStory !== null && secondsPerStory > SONG_HANDOFF_BARS.secondsPerStory
      ? [
          `A story cost ${secondsPerStory} seconds; the bar is ${SONG_HANDOFF_BARS.secondsPerStory}.`,
        ]
      : []),
  ];
  return {
    worthIt: reasons.length === 0,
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
