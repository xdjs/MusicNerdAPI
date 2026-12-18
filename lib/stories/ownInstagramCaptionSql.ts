import { sql } from "drizzle-orm";
import { publicSocialPostSql } from "@/lib/sourcePublication/publicSocialPostSql";
import { MIN_EXCERPT_CHARS } from "./generate/const";

/**
 * A saved Instagram post whose caption may be story evidence: the artist's own public post under
 * the profile's current handle, with columns that still agree with the scraped payload. Fails
 * closed: a missing handle, date or payload field makes the row ineligible.
 *
 * @param aliases - The aliases of the joined `artist_social_posts` and `artists` rows (code constants, never input).
 */
export function ownInstagramCaptionSql(aliases: { post: string; artist: string }) {
  const p = sql.raw(aliases.post);
  const a = sql.raw(aliases.artist);
  return sql`((${p}.platform='instagram'
    and ${publicSocialPostSql(aliases.post)}
    and lower(trim(${p}.owner_username))=lower(trim(leading '@' from trim(${a}.instagram)))
    and ${p}.raw->>'ownerUsername'=${p}.owner_username
    and ${p}.raw->>'id'=${p}.platform_post_id
    and ${p}.raw->>'url'=${p}.url
    and ${p}.raw->>'shortCode'=split_part(${p}.url,'/',5)
    and ${p}.raw->>'caption'=${p}.caption
    and ${p}.url ~ '^https://(www[.])?instagram[.]com/(p|reel|tv)/[a-zA-Z0-9_-]+/?$'
    and ${p}.posted_at<=now()
    and length(trim(${p}.caption))>=${sql.raw(String(MIN_EXCERPT_CHARS))}
    and not exists(select 1 from unnest(array['isRepost','isRetweet','private','isPrivate',
      'ownerIsPrivate','isAd','isSponsored','isPaidPartnership']) flags(f)
      where coalesce(${p}.raw->>f,'false')<>'false')
    and coalesce(${p}.raw->'owner'->>'is_private','false')='false') is true)`;
}
