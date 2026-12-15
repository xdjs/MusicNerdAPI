import { sql } from "drizzle-orm";
import { publicSocialPostSql } from "@/lib/sourcePublication/publicSocialPostSql";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";
import { storyPageSql } from "./read/storyPageSql";

/**
 * Stories keep a citation URL, not a source ID. Public web links can stand alone.
 * A matching source for this artist can veto display, even after a story is saved.
 * Compare the original link without changing the URL returned to the listener.
 */
export function publicStorySourceSql() {
  const page = storyPageSql(sql`stories.source_url`);
  return sql`not exists (
    select 1 from artist_vault_sources v
    where v.artist_id = stories.artist_id
      and ${storyPageSql(sql`v.url`)} = ${page}
      and (${publicVaultSourceSql()} and v.file_path is null
        and v.origin is distinct from 'upload' and v.updated_at <= stories.created_at) is not true
  ) and not exists (
    select 1 from artist_social_posts s
    where s.artist_id = stories.artist_id
      and ${storyPageSql(sql`s.url`)} = ${page}
      and (${publicSocialPostSql()}
        and coalesce(s.raw->>'isRepost','false')='false'
        and coalesce(s.raw->>'isRetweet','false')='false'
        and coalesce(s.raw->>'private','false')='false'
        and coalesce(s.raw->>'isPrivate','false')='false') is not true
  )`;
}
