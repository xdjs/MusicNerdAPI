import { savedStoryEvidenceSql } from "./savedStoryEvidenceSql";
import { sql } from "drizzle-orm";
import { publicSocialPostSql } from "@/lib/sourcePublication/publicSocialPostSql";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";
import { instagramStorySourceSql } from "./instagramStorySourceSql";
import { storyPageSql } from "./storyPageSql";

/**
 * Stories keep a citation URL, not a source ID. Public web links can stand alone.
 * A matching source for this artist can veto display, even after a story is saved.
 * Publication governs citations, including PDFs. Storage metadata is never selected.
 * Keep history as a per-row check. Joining it into the list can reorder tied cards.
 * Compare the original link without changing the URL returned to the listener.
 * An Instagram post link is the exception to standing alone: see `instagramStorySourceSql`.
 */
export function publicStorySourceSql(viewerId?: string) {
  const page = storyPageSql(sql`stories.source_url`);
  // A story linked to a second artist (`story_artists`) is shown as theirs too, so their own
  // decision about the same page vetoes it for them exactly as the owner's does.
  const whose = (column: ReturnType<typeof sql>) =>
    viewerId
      ? sql`${column} in (stories.artist_id, ${viewerId}::uuid)`
      : sql`${column} = stories.artist_id`;
  return sql`not exists (
    select 1 from artist_vault_sources v
    where ${whose(sql`v.artist_id`)}
      and ${storyPageSql(sql`v.url`)} = ${page}
      and (${publicVaultSourceSql()}) is not true
  ) and (${savedStoryEvidenceSql()}) is true and not exists (
    select 1 from artist_social_posts s
    where ${whose(sql`s.artist_id`)}
      and ${storyPageSql(sql`s.url`)} = ${page}
      and (${publicSocialPostSql()}
        and coalesce(s.raw->>'isRepost','false')='false'
        and coalesce(s.raw->>'isRetweet','false')='false'
        and coalesce(s.raw->>'private','false')='false'
        and coalesce(s.raw->>'isPrivate','false')='false') is not true
  ) and ${instagramStorySourceSql()}`;
}
