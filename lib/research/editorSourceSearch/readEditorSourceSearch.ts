import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import type {
  EditorSourceSearch,
  EditorSourceSearchPhase,
} from "@/lib/research/editorSourceSearch/types";

const PHASES: Record<string, EditorSourceSearchPhase> = {
  queued: "pending",
  pending: "pending",
  running: "running",
  done: "done",
  failed: "failed",
};

/**
 * The editor source search a requestId started, with the sources it has added
 * (those attributed to the job's activity). Reading never queues or runs work.
 *
 * @param requestId - The caller's request key.
 * @returns The search, or null when no source search carries the requestId.
 */
export async function readEditorSourceSearch(
  requestId: string,
): Promise<EditorSourceSearch | null> {
  const [row] = rowsOf(
    await db.execute(sql`
      select job.id, job.artist_id, job.status, job.state->>'requesterId' as requester_id,
             (select count(*) from artist_vault_sources source
               where job.activity_id is not null and source.activity_id = job.activity_id) as count
        from artist_research_jobs job
       where job.kind = 'source_search' and job.state->>'requestId' = ${requestId}
       order by job.created_at desc
       limit 1`),
  ) as Array<{
    id: string;
    artist_id: string;
    status: string;
    requester_id: string | null;
    count: number | string;
  }>;
  if (!row) return null;
  return {
    jobId: row.id,
    artistId: row.artist_id,
    requesterId: row.requester_id,
    phase: PHASES[row.status] ?? "pending",
    count: Number(row.count),
  };
}
