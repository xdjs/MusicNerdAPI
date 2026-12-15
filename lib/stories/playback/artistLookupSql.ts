import { sql } from "drizzle-orm";
import type { PlaybackRequest } from "./types";

/** Keep a service ID tied to the exact reviewed track. Never fill a weak mapping with a local one. */
export function artistLookupSql(
  { id, provider }: NonNullable<PlaybackRequest["artist"]>,
  track?: PlaybackRequest["track"],
) {
  if (provider === "musicnerd")
    return sql`select id as "artistId", 'manual' as confidence, false as conflict
    from artists where id=${id}::uuid`;
  const platform = provider === "apple" ? "apple_music" : provider;
  const column = provider === "spotify" ? sql`a.spotify` : sql`a.deezer`;
  const directory =
    provider === "apple"
      ? sql`false`
      : sql`(
    musicnerd_private.catalog_link_was_disconnected(c.artist_id, ${platform})
    or exists(select 1 from artists a where
      (a.id=c.artist_id and nullif(${column},'') <> ${id})
       or (a.id<>c.artist_id and ${column}=${id}))
  )`;
  const conflict = sql`${directory}
    or exists(select 1 from artist_mapping_exclusions x
      where x.artist_id=c.artist_id and x.platform=${platform})`;
  if (track?.provider !== provider)
    return sql`select c.artist_id as "artistId",c.confidence,(${conflict}) as conflict
      from artist_id_mappings c where c.platform=${platform} and c.platform_id=${id} limit 2`;
  const pair = track.id;
  return sql`with mapped as (
    select artist_id,confidence from artist_id_mappings
    where platform=${platform} and platform_id=${id}
  ), reviewed as (
    select l.artist_id, (l.withdrawn_at is null and l.reviewed_at<=now() and l.valid_until>now()
      and l.billing_revision is not distinct from
        musicnerd_private.story_billing_revision(l.service,l.track_id)) as current_review
    from recording_artist_links l
    where l.service=${provider} and l.track_id=${pair} and l.service_artist_id=${id}
    order by (l.withdrawn_at is null) desc,l.reviewed_at desc,l.id desc limit 1
  ), candidate as (
    select artist_id,confidence,false as scoped from mapped
    union all
    select artist_id,'manual',true from reviewed where not exists(select 1 from mapped)
  )
  select c.artist_id as "artistId",c.confidence,c.scoped as "recordingOnly",
    (${conflict}
      or exists(select 1 from artist_id_mappings other where other.platform=${platform}
        and other.artist_id=c.artist_id and other.platform_id<>${id})
      or exists(select 1 from reviewed r where r.artist_id<>c.artist_id or not r.current_review)
      or (exists(select 1 from reviewed) and exists(
        select 1 from recording_artist_links peer where peer.service=${provider}
          and peer.service_artist_id=${id} and peer.artist_id<>c.artist_id
          and peer.withdrawn_at is null and peer.reviewed_at<=now() and peer.valid_until>now()))
      or exists(select 1 from recording_artist_links l where l.service=${provider}
        and l.track_id=${pair} and l.artist_id=c.artist_id and l.service_artist_id<>${id}
        and l.withdrawn_at is null)
    ) as conflict from candidate c limit 2`;
}
