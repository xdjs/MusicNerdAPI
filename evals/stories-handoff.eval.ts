import { Eval } from "braintrust";
import { describeEvalError } from "@/lib/evals/describeEvalError";
import { experimentName } from "@/lib/evals/experimentName";
import { runSongHandoff, type SongHandoffResult } from "@/lib/evals/runSongHandoff";
import { SONG_HANDOFF_CASES, type SongHandoffCase } from "@/lib/evals/songHandoffCases";
import { songHandoffReporter } from "@/lib/evals/songHandoffReporter";
import { MODEL_STORY_SELECTION } from "@/lib/stories/generate/const";

/**
 * Hand-off suite: is it worth giving the passages a song's research sets aside to the artist's
 * own stories, and from how many leftover passages? (Pete, 2026-12-21: an interview read for one
 * 10cc song held stories about others, and nothing kept them.)
 *
 * For each song in `lib/evals/songHandoffCases.ts` it replays the song's research (Wikipedia,
 * one search, the artist's saved sources) and keeps only the pages the artist's own run would
 * not read anyway (its saved sources, and the results of its own search). From those it takes
 * the passages that do not name the song and runs the artist's selection, writer, source check
 * and editor on them, dropping what is already told (`lib/evals/runSongHandoff.ts`). It reads
 * the staging database and writes nothing; the hand-off is not part of the job.
 *
 * It measures and does not gate: the reporter prints each song, every new story's headline and
 * source for a person to judge, and a verdict against bars set before the first run
 * (`lib/evals/songHandoffVerdict.ts`): worth building, not, or inconclusive when the share of
 * songs with a story is too near the middle for this many cases. The source check, the editor
 * and the duplicate check are the job's own; whether a story is worth telling is for the reader
 * of the report.
 *
 * Spend is bounded by the fixed cases: per song two searches, one selection, at most six
 * writer calls, one source check and one editor call. Needs `EXA_API_KEY` as well as the usual eval secrets.
 *
 *   pnpm eval evals/stories-handoff.eval.ts          # hosted: records to Braintrust
 *   pnpm eval:local evals/stories-handoff.eval.ts    # from .env.local, nothing sent to Braintrust
 */

const SHA = process.env.GITHUB_SHA ?? "local";

// Every case searches: without the key the run would only report sixteen failures.
if (!process.env.EXA_API_KEY?.trim())
  throw new Error("stories-handoff needs EXA_API_KEY: it is missing or empty");

type Output = SongHandoffResult | { error: string };

Eval(
  "music-nerd",
  {
    experimentName: experimentName("stories-handoff", MODEL_STORY_SELECTION, SHA),
    metadata: { suite: "stories-handoff", selectionModel: MODEL_STORY_SELECTION, sha: SHA },
    // One at a time: the seconds a song adds must not measure another song's calls.
    maxConcurrency: 1,
    data: () =>
      SONG_HANDOFF_CASES.map(c => ({
        input: c,
        metadata: { key: c.key, artist: c.artistName, track: c.track },
      })),
    task: async (input: SongHandoffCase): Promise<Output> => {
      try {
        const result = await runSongHandoff(input);
        console.log(
          `[stories-handoff] ${input.key} leftover=${result.leftover} leads=${result.leads} stories=${result.stories.length} seconds=${result.seconds}`,
        );
        return result;
      } catch (error) {
        // Never the raw message: a failed query's carries its SQL and values (public log).
        // A search failure's own message is a fixed phrase and a status, safe to show.
        const search = error instanceof Error && /^Exa \w+ failed: HTTP \d{3}$/.test(error.message);
        const message = search ? (error as Error).message : describeEvalError(error);
        console.error(`[stories-handoff] ${input.key}: ${message}`);
        return { error: message };
      }
    },
    scores: [
      // 1 when the hand-off gave this song at least one new, source-checked story.
      ({ output }) => ({
        name: "gave_a_story",
        score: "stories" in output && output.stories.length > 0 ? 1 : 0,
      }),
      // 1 when the case ran at all; a failed case is not a "no".
      ({ output }) => ({ name: "ran", score: "error" in output ? 0 : 1 }),
    ],
  },
  { reporter: songHandoffReporter },
);
