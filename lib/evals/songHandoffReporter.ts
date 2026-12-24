import { Reporter } from "braintrust";
import { formatSongHandoffReport } from "@/lib/evals/formatSongHandoffReport";
import type { SongHandoffResult } from "@/lib/evals/runSongHandoff";

/** The parts of a Braintrust result row the reporter reads; the SDK types them as a union. */
type ResultRow = { output?: unknown; error?: unknown; metadata?: Record<string, unknown> };

/**
 * The hand-off suite's reporter: `formatSongHandoffReport`, then the Braintrust experiment
 * link. The suite measures; it does not gate. It fails only when a case could not be run, so
 * a broken run is never read as "not worth building".
 */
export const songHandoffReporter = Reporter<boolean>("song-handoff", {
  reportEval(evaluator, result) {
    console.log(`\n${evaluator.evalName}`);
    const rows = (result.results as unknown as ResultRow[]).map(r => {
      const output = (r.output ?? {}) as Partial<SongHandoffResult> & { error?: string };
      const error = output.error ?? (r.error ? String(r.error) : undefined);
      return {
        key: String(r.metadata?.key ?? ""),
        ...(error ? { error } : { output: output as SongHandoffResult }),
      };
    });
    for (const line of formatSongHandoffReport(rows)) console.log(line);
    if (result.summary.experimentUrl) console.log(`experiment: ${result.summary.experimentUrl}`);
    return rows.every(row => !("error" in row));
  },
  reportRun(reports) {
    return reports.every(Boolean);
  },
});
