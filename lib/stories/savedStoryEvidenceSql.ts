import { sql } from "drizzle-orm";
import { instagramStoryEvidenceSql } from "./instagramStoryEvidenceSql";
import { storyPageSql } from "./storyPageSql";

/**
 * A saved story has a URL instead of a source revision. Compare retained originals from
 * its lifetime with the current page. The vault keeps the previous approved snapshot
 * when evidence changes. A timestamp or a classification edit alone says nothing about
 * the text. An older version cannot invalidate a newly verified replacement.
 * A caption has no retained versions, so `instagramStoryEvidenceSql` compares its receipt.
 */
export function savedStoryEvidenceSql() {
  return sql`not exists (
    select 1 from artist_vault_source_versions r
    left join artist_vault_sources current_source
      on current_source.id = r.source_id and current_source.artist_id = r.artist_id
    where r.artist_id = stories.artist_id and r.captured_at >= stories.created_at
      and ${storyPageSql(sql`r.snapshot->>'url'`)} = ${storyPageSql(sql`stories.source_url`)}
      and (current_source.id is null
        or ${storyPageSql(sql`current_source.url`)} is distinct from ${storyPageSql(sql`stories.source_url`)}
        or coalesce(nullif(r.snapshot->>'extractedText',''),r.snapshot->>'snippet')
          is distinct from coalesce(nullif(current_source.extracted_text,''),current_source.snippet))
  ) and ${instagramStoryEvidenceSql()}`;
}
