import { aliasRowsSchema } from "./requestSchemas";
import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { resolvePlaybackSubject } from "./resolvePlaybackSubject";
import type { PlaybackRequest, Subject } from "./types";
import { artistLookupSql } from "./artistLookupSql";

/** Never match names, titles, ISRC alone or a weak provider suggestion. */
export async function loadPlaybackSubject(
  tx: Pick<TransactionDb, "execute">,
  input: Pick<PlaybackRequest, "artist" | "track">,
): Promise<Subject & { selectedArtistId?: string }> {
  const { artist, track } = input;
  const aliases = artist ? rowsOf(await tx.execute(artistLookupSql(artist, track))) : [];
  // The left join preserves a blocked or incompletely billed placement as a conflict.
  const billed = track
    ? rowsOf(
        await tx.execute(sql`
   select p.recording_id as "recordingId",p.release_id as "releaseId",
     c.position,c.artist_id as "artistId",
     (p.withdrawn_at is null and p.reviewed_at<=now() and p.valid_until>now()
       and musicnerd_private.story_billing_complete(p.recording_id)) as active
   from recording_placements p left join recording_credits c on c.recording_id=p.recording_id
     and c.role='primary' and c.withdrawn_at is null
   where p.service=${track.provider} and p.track_id=${track.id}
   order by c.position limit 33`),
      )
    : [];
  const subject = resolvePlaybackSubject(input, aliases, billed);
  if (!artist || artist.provider === "musicnerd" || !subject.artistIds.length) return subject;
  // An explicit co-primary can own the URL without owning the first billing position.
  const selectedArtistId = aliasRowsSchema.parse(aliases)[0]?.artistId;
  return { ...subject, selectedArtistId };
}
