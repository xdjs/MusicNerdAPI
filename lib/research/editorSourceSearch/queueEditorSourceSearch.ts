import { sql } from "drizzle-orm";
import { recordArtistActivity } from "@/lib/activity/recordArtistActivity";
import { rowsOf } from "@/lib/db/rowsOf";
import { withScopedArtistWrite } from "@/lib/ownership/withScopedArtistWrite";

/** How long after an artist's last source search started a new one is refused. */
export const EDITOR_SOURCE_SEARCH_COOLDOWN_MS = 30 * 60 * 1000;

export type QueueEditorSourceSearchResult =
  { kind: "queued"; jobId: string } | { kind: "busy" } | { kind: "cooldown"; retryAfterS: number };

/**
 * Queues the editor's web source search as a `source_search` job. Run inside
 * the caller's `withArtistOperation`, so the activity and every source the job
 * adds are attributed to them under the claim it started with. One search per
 * artist is live at a time, and a new one waits out the cooldown.
 *
 * @param artistId - The artist.
 * @param input - The artist's approved claim (or null), the requestId and the requester.
 * @returns The queued job, or why none was queued.
 */
export async function queueEditorSourceSearch(
  artistId: string,
  input: { claimId: string | null; requestId: string; userId: string },
): Promise<QueueEditorSourceSearchResult> {
  return withScopedArtistWrite(artistId, async tx => {
    const [recent] = rowsOf(
      await tx.execute(sql`
        select bool_or(status in ('pending', 'running')) as live, max(created_at)::text as last_started
          from artist_research_jobs
         where artist_id = ${artistId}::uuid and kind = 'source_search'`),
    ) as Array<{ live: boolean | null; last_started: string | null }>;
    if (recent?.live) return { kind: "busy" };
    const elapsed = recent?.last_started ? Date.now() - Date.parse(recent.last_started) : Infinity;
    if (elapsed < EDITOR_SOURCE_SEARCH_COOLDOWN_MS)
      return {
        kind: "cooldown",
        retryAfterS: Math.ceil((EDITOR_SOURCE_SEARCH_COOLDOWN_MS - elapsed) / 1000),
      };
    const activityId = await recordArtistActivity(artistId, "source_search", {}, tx);
    const state = { claimId: input.claimId, requestId: input.requestId, requesterId: input.userId };
    const [inserted] = rowsOf(
      await tx.execute(sql`
        insert into artist_research_jobs (artist_id, kind, total, state, activity_id)
        values (${artistId}::uuid, 'source_search', ${null}, ${JSON.stringify(state)}::jsonb,
                ${activityId}::uuid)
        on conflict do nothing returning id`),
    ) as Array<{ id: string }>;
    return inserted ? { kind: "queued", jobId: inserted.id } : { kind: "busy" };
  });
}
