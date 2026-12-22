import type { SongHandoffResult } from "@/lib/evals/runSongHandoff";
import { SONG_HANDOFF_BARS, songHandoffVerdict } from "@/lib/evals/songHandoffVerdict";

/** One case as the report reads it: its key and what the run gave, or why it could not run. */
export type SongHandoffReportRow = { key: string; error?: string; output?: SongHandoffResult };

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * The hand-off suite's report, as lines: one per song with what could decide whether to run
 * the hand-off (pages only the song's research reads, leftover passages and characters) and
 * what it gave, each new story's headline and public source, then the verdict: worth building,
 * not, or inconclusive, and from how many leftover passages. Headlines and URLs only, never
 * page text.
 *
 * @param rows - Every case of the run.
 * @returns The lines to print.
 */
export function formatSongHandoffReport(rows: SongHandoffReportRow[]): string[] {
  const lines = [
    "",
    "song | pages (only the song's research reads) | leftover passages there (chars) | leftover the artist's run reaches anyway | leads | repeats | source-checked | new stories | seconds",
  ];
  for (const { key, error, output: o } of rows)
    lines.push(
      error || !o
        ? `${key} | not run: ${error ?? "no output"}`
        : `${key} | ${o.pages} (${o.songOnlyPages}) | ${o.leftover} (${o.leftoverChars}) | ${o.reachedAnyway} | ${o.leads} | ${o.repeats} | ${o.checked} | ${o.stories.length} | ${o.seconds}`,
    );
  lines.push("", "New stories (for a person to judge):");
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
  const said = {
    worth: "worth building.",
    not: "not worth building.",
    inconclusive: "inconclusive.",
    invalid: "no answer; the run is not valid.",
  }[verdict.verdict];
  lines.push(
    "",
    `Songs with a new story: ${verdict.withStories} of ${verdict.cases - verdict.errors} (${percent(verdict.hitRate)}; worth building from ${percent(SONG_HANDOFF_BARS.worth)}, not below ${percent(SONG_HANDOFF_BARS.not)})`,
    `New stories: ${verdict.stories}; seconds per story, as a separate call: ${verdict.secondsPerStory ?? "none"}`,
    "",
    "Run only from N leftover passages | stories kept | empty runs skipped",
    ...verdict.thresholds.map(
      t => `  ${t.leftover} | ${percent(t.storiesKept)} | ${percent(t.emptyRunsSkipped)}`,
    ),
    "",
    `Verdict: ${said}${verdict.reasons.length ? " " + verdict.reasons.join(" ") : ""}${
      verdict.worthIt && verdict.threshold
        ? ` Run it from ${verdict.threshold.leftover} leftover passages: keeps ${percent(verdict.threshold.storiesKept)} of the stories and skips ${percent(verdict.threshold.emptyRunsSkipped)} of the empty runs.`
        : ""
    }`,
  );
  return lines;
}
