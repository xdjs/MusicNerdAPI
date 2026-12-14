import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { resolvePlaybackSubject } from "./resolvePlaybackSubject";
import type { PlaybackRequest } from "./types";

function artistSql({ id, provider }: NonNullable<PlaybackRequest["artist"]>) {
  if (provider === "musicnerd")
    return sql`select id as "artistId", 'manual' as confidence, false as conflict
    from artists where id=${id}::uuid`;
  const platform = provider === "apple" ? "apple_music" : provider;
  const projection =
    provider === "apple"
      ? sql`false`
      : sql`(
   musicnerd_private.catalog_link_was_disconnected(m.artist_id, m.platform)
   or exists(select 1 from artists a where
     (a.id=m.artist_id and nullif(${provider === "spotify" ? sql`a.spotify` : sql`a.deezer`},'') <> m.platform_id)
      or (a.id<>m.artist_id and ${provider === "spotify" ? sql`a.spotify` : sql`a.deezer`}=m.platform_id))
 )`;
  return sql`select m.artist_id as "artistId",m.confidence,
      (${projection} or exists (select 1 from artist_mapping_exclusions x
          where x.artist_id=m.artist_id and x.platform=m.platform)) as conflict
    from artist_id_mappings m where m.platform=${platform} and m.platform_id=${id} limit 2`;
}

/** Never match names, titles, ISRC alone or a weak provider suggestion. */
export async function loadPlaybackSubject(
  tx: Pick<TransactionDb, "execute">,
  input: PlaybackRequest,
) {
  const { artist, track } = input;
  const aliases = artist ? rowsOf(await tx.execute(artistSql(artist))) : [];
  // The left join preserves a blocked or incompletely billed placement as a conflict.
  const billed = track
    ? rowsOf(
        await tx.execute(sql`
   select p.recording_id as "recordingId",p.release_id as "releaseId",
     c.position,c.artist_id as "artistId",
     (p.withdrawn_at is null and p.reviewed_at<=now() and p.valid_until>now()
       and c.reviewed_at<=now() and c.valid_until>now()) as active
   from recording_placements p left join recording_credits c on c.recording_id=p.recording_id
     and c.role='primary' and c.withdrawn_at is null
   where p.service=${track.provider} and p.track_id=${track.id}
   order by c.position limit 33`),
      )
    : [];
  return resolvePlaybackSubject(input, aliases, billed);
}
