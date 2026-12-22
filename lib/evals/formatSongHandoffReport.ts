import type { SongHandoffResult } from "@/lib/evals/runSongHandoff";
import { SONG_HANDOFF_BARS, songHandoffVerdict } from "@/lib/evals/songHandoffVerdict";

/** One case as the report reads it: its key and what the run gave, or why it could not run. */
export type SongHandoffReportRow = { key: string; error?: string; output?: SongHandoffResult };

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * The hand-off suite's report, as lines: one per song with what could decide whether to run
 * the hand-off (pages, leftover passages and characters) and what it gave, each new story's
 * headline and public source, then the verdict: worth building or not, and from how many
 * leftover passages. Headlines and URLs only, never page text.
 *
 * @param rows - Every case of the run.
 * @returns The lines to print.
 */
export function formatSongHandoffReport(rows: SongHandoffReportRow[]): string[] {
  const lines = [
    "",
    "song | pages | longest page | leftover passages (chars) | leads | repeats | new stories | seconds",
  ];
  for (const { key, error, output: o } of rows)
    lines.push(
      error || !o
        ? `${key} | not run: ${error ?? "no output"}`
        : `${key} | ${o.pages} | ${o.longestPage} | ${o.leftover} (${o.leftoverChars}) | ${o.leads} | ${o.repeats} | ${o.stories.length} | ${o.seconds}`,
    );
  lines.push("", "New stories:");
  for (const { key, output } of rows)
    for (const story of output?.stories ?? [])
      lines.push(`  ${key}: ${story.headline} (${story.url})`);
  const verdict = songHandoffVerdict(
    rows.map(({ key, error, output }) => ({
      key,
      leftover: output?.leftover ?? 0,
      stories: output?.stories.length ?? 0,
      seconds: output?.seconds ?? 0,
      ...(error || !output ? { error: error ?? "no output" } : {}),
    })),
  );
  lines.push(
    "",
    `Songs with a new story: ${verdict.withStories} of ${verdict.cases - verdict.errors} (${percent(verdict.hitRate)}; bar ${percent(SONG_HANDOFF_BARS.hitRate)})`,
    `New stories: ${verdict.stories}; seconds per story: ${verdict.secondsPerStory ?? "none"} (bar ${SONG_HANDOFF_BARS.secondsPerStory})`,
    "",
    "Run only from N leftover passages | stories kept | empty runs skipped",
    ...verdict.thresholds.map(
      t => `  ${t.leftover} | ${percent(t.storiesKept)} | ${percent(t.emptyRunsSkipped)}`,
    ),
    "",
    verdict.worthIt
      ? `Verdict: worth building.${verdict.threshold ? ` Run it from ${verdict.threshold.leftover} leftover passages: keeps ${percent(verdict.threshold.storiesKept)} of the stories and skips ${percent(verdict.threshold.emptyRunsSkipped)} of the empty runs.` : ""}`
      : `Verdict: not worth building. ${verdict.reasons.join(" ")}`,
  );
  return lines;
}
