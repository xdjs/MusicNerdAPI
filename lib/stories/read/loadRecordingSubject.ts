import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { resolvePlaybackSubject } from "../playback/resolvePlaybackSubject";
import type { Subject } from "../playback/types";
import { activePlacement } from "./const";
import { mismatchSchema } from "./schemas";

/** A recording is independent of its releases. Require a current placement and full billing. */
export async function loadRecordingSubject(
  tx: Pick<TransactionDb, "execute">,
  artistId: string,
  recordingId: string,
  releaseId?: string,
): Promise<Subject> {
  const rows = rowsOf(
    await tx.execute(sql`
  select r.id as "recordingId",${releaseId ?? null}::uuid as "releaseId",
     c.artist_id as "artistId", c.position,(c.reviewed_at<=now() and c.valid_until>now()
       and musicnerd_private.story_billing_complete(r.id)) as active
  from music_recordings r left join recording_credits c on c.recording_id=r.id
     and c.role='primary' and c.withdrawn_at is null
  where r.id=${recordingId}::uuid and exists (
   select 1 from recording_placements p where p.recording_id=r.id and ${activePlacement}
   ${releaseId ? sql`and p.release_id=${releaseId}::uuid` : sql``})
  order by c.position limit 33`),
  );
  if (!rows.length) {
    let conflict = false;
    if (releaseId) {
      const [row] = rowsOf(
        await tx.execute(sql`
   select exists(select 1 from recording_placements p where p.recording_id=${recordingId}::uuid and ${activePlacement})
    and exists(select 1 from recording_placements p where p.release_id=${releaseId}::uuid and ${activePlacement}) as conflict`),
      );
      const check = mismatchSchema.safeParse(row);
      if (!check.success) throw Error("Incomplete release lookup");
      conflict = check.data.conflict;
    }
    return {
      match: conflict ? "conflict" : "unresolved",
      artistIds: [],
      recordingId: null,
      releaseId: null,
    };
  }
  const artist = { provider: "musicnerd" as const, id: artistId };
  return resolvePlaybackSubject(
    { artist },
    [{ artistId, confidence: "manual", conflict: false }],
    rows,
  );
}
