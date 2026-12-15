import { sql } from "drizzle-orm";
import { publicSocialPostSql } from "@/lib/sourcePublication/publicSocialPostSql";
import { vaultSourceRevisionSql } from "@/lib/sourcePublication/vaultSourceRevisionSql";
import { socialPostRevisionSql } from "@/lib/sourcePublication/socialPostRevisionSql";

/**
 * Only public originals. A caption is account text, never speech. Fingerprint
 * full text and attribution. Research can inspect the entire stored original.
 * Playback selects just the requested evidence via loadPlaybackProofs.
 * Only a separately submitted, explicitly public description can speak for a video.
 */
export function currentStorySourcesSql(
  artistIds: string[],
  sourceIds: string[] | "research",
  withRevision = sourceIds === "research",
) {
  if (!artistIds.length || !sourceIds.length) throw new Error("Source scope required");
  const ids = (values: string[]) =>
    sql.join(
      values.map(id => sql`${id}::uuid`),
      sql`,`,
    );
  const artists = ids(artistIds);
  const sources = sourceIds === "research" ? null : ids(sourceIds);
  return sql`
  select v.id,v.artist_id as "artistId",'vault' as "sourceKind",v.url,
     v.extracted_text as document,left(v.title,1000) as heading,
     ${!withRevision ? sql`` : sql`v.updated_at as observed, ${vaultSourceRevisionSql()} as "unitRevision",`}
     case when v.url ~* '^https://(www[.])?(youtube[.]com|youtu[.]be)/' then 'video_description' else 'page' end as attribution,
     encode(sha256(convert_to(jsonb_build_array(v.id,v.artist_id,v.url,v.title,v.type,v.origin,v.publication,extract(epoch from v.updated_at),v.extracted_text)::text,'UTF8')),'hex') as revision
   from artist_vault_sources v
   where v.artist_id in (${artists}) ${sources ? sql`and v.id in (${sources})` : sql``}
     and v.status='approved' and (v.publication='public' or (v.publication='inherit'
       and musicnerd_private.story_inherited_link(v.artist_id,v.id)))
     and v.file_path is null and v.origin is distinct from 'upload'
     and coalesce(v.type,'') not in ('social_caption','reel_transcript')
     and nullif(btrim(v.extracted_text),'') is not null
     and v.url !~* '^https?://([^/]+[.])?instagram[.]com/'
     and (v.url !~* '^https?://([^/]+[.])?(youtube[.]com|youtu[.]be)([:/]|$)' or
       (v.origin='submission' and v.type='video_description' and v.publication='public'))
  union all
  select s.id,s.artist_id as "artistId",'social' as "sourceKind",s.url,s.caption as document,null::text as heading,
    ${!withRevision ? sql`` : sql`s.posted_at as observed, ${socialPostRevisionSql()} as "unitRevision",`}
    case when cardinality(s.coauthors)>0 or coalesce(s.raw->'coauthorProducers','[]'::jsonb)<>'[]'::jsonb then 'shared_caption' else 'caption' end as attribution,
    encode(sha256(convert_to(jsonb_build_array(s.id,s.artist_id,s.platform,s.platform_post_id,s.url,s.owner_username,
       s.coauthors,s.raw->>'ownerId',s.raw->'coauthorProducers',extract(epoch from s.posted_at),s.caption)::text,'UTF8')),'hex') as revision
   from artist_social_posts s join artists a on a.id=s.artist_id
   where s.artist_id in (${artists}) ${sources ? sql`and s.id in (${sources})` : sql``} and ${publicSocialPostSql()}
     and s.platform='instagram' and nullif(btrim(s.caption),'') is not null
     and s.url ~ '^https://(www[.])?instagram[.]com/(p|reel|tv)/[A-Za-z0-9_-]+/?$'
     and lower(btrim(a.instagram)) in (
       lower(ltrim(s.owner_username,'@')), '@'||lower(ltrim(s.owner_username,'@')),
       'https://www.instagram.com/'||lower(ltrim(s.owner_username,'@'))||'/',
       'https://www.instagram.com/'||lower(ltrim(s.owner_username,'@')),
       'https://instagram.com/'||lower(ltrim(s.owner_username,'@'))||'/',
       'https://instagram.com/'||lower(ltrim(s.owner_username,'@')))
     and s.raw->>'ownerId' ~ '^[1-9][0-9]{0,39}$'
     and s.raw->>'id'=s.platform_post_id
     and s.raw->>'shortCode' = split_part(s.url,'/',5)
     and exists(select 1 from artist_id_mappings m where m.artist_id=s.artist_id and m.platform='instagram'
       and m.platform_id=s.raw->>'ownerId' and m.confidence='manual')
     and not exists(select 1 from artist_id_mappings m where m.platform='instagram'
       and ((m.artist_id<>s.artist_id and m.platform_id=s.raw->>'ownerId')
         or (m.artist_id=s.artist_id and m.platform_id<>s.raw->>'ownerId')))
     and s.owner_username ~ '^@?[A-Za-z0-9_.]{1,30}$'
     and not exists(select 1 from artist_mapping_exclusions x where x.artist_id=s.artist_id and x.platform='instagram')
     and (s.raw->>'ownerUsername' is null or lower(s.raw->>'ownerUsername')=lower(ltrim(btrim(s.owner_username),'@')))
     and coalesce(s.raw->>'private','false')='false'
     and coalesce(s.raw->>'isPrivate','false')='false'
     and coalesce(s.raw->>'isRepost','false')='false'
     and coalesce(s.raw->>'isRetweet','false')='false'
     and s.posted_at<=now()`;
}
