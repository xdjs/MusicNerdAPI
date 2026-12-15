import { loadRecordingSubject } from "./loadRecordingSubject";
import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import type { StoryTarget } from "../types";
import { titleKey } from "../titleKey";
import type { Subject } from "../playback/types";
import { activePlacement } from "./const";
import { titleBindingSchema } from "./schemas";

/** Bridge saved title reads only to a unique active catalog scope. Never return a guessed ID. */
export async function loadTitleSubject(
  tx: Pick<TransactionDb, "execute">,
  artistId: string,
  { track, album }: StoryTarget,
): Promise<Subject> {
  const artist: Subject = {
    match: "artist",
    artistIds: [artistId],
    recordingId: null,
    releaseId: null,
  };
  if (!track && !album) return artist;
  const rows = rowsOf(
    await tx.execute(sql`
  select distinct ${track ? sql`r.id` : sql`null::uuid`} as "recordingId",
    ${track ? sql`null::uuid` : sql`p.release_id`} as "releaseId"
  from recording_credits c join music_recordings r on r.id=c.recording_id
  join recording_placements p on p.recording_id=r.id
  ${album ? sql`join music_releases l on l.id=p.release_id` : sql``}
  where c.artist_id=${artistId}::uuid and c.role='primary' and c.withdrawn_at is null
    and ${activePlacement}
    ${track ? sql`and btrim(regexp_replace(lower(r.title),'[[:space:]]+',' ','g'))=${titleKey(track)}` : sql``}
    ${album ? sql`and btrim(regexp_replace(lower(l.title),'[[:space:]]+',' ','g'))=${titleKey(album)}` : sql``}
    and musicnerd_private.story_billing_complete(r.id)
  limit 2`),
  );
  if (rows.length !== 1) return artist;
  const row = titleBindingSchema.safeParse(rows[0]);
  if (!row.success) throw Error("Incomplete title lookup");
  if (!track) return { ...artist, ...row.data };
  // A title can identify one recording without proving a contributor role.
  // Reuse the exact-ID resolver within this read-only snapshot for the
  // complete ordered billing. The path artist still owns profile fallback.
  if (!row.data.recordingId) return artist;
  const subject = await loadRecordingSubject(tx, artistId.toLowerCase(), row.data.recordingId);
  return subject.match === "recording" ? subject : artist;
}
