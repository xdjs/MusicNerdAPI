import { sql } from "drizzle-orm";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";
import { publicEvidenceSql } from "@/lib/sourcePublication/publicEvidenceSql";
import { publicStorySourceSql } from "@/lib/stories/publicStorySourceSql";
import { storyPageSql } from "@/lib/stories/storyPageSql";

/** Require the current edition and a public parent. A confirmed catalog match
 * alone does not publish an article. Either URL can veto a redirected page. */
export function publicArticleSql() {
  const link = storyPageSql(sql`links.url`);
  const original = sql`${publicEvidenceSql()} and length(btrim(e.original_text))>=200
   and position(btrim(e.original_text) in a.body)>0`;
  return sql`(q.status='ready' or q.status in ('pending','running')) and a.queue_id=q.id and a.digest=q.current_digest
 and ( (a.proof='vault' and exists(
   select 1 from artist_vault_sources v where v.id=a.vault_id and v.artist_id=q.artist_id
   and v.url=q.url and ${publicVaultSourceSql()} and v.file_path is null and v.origin<>'upload'
   and md5(coalesce(v.extracted_text,''))=a.vault_hash
 )) or (a.proof='catalog' and (exists(
   select 1 from stories where stories.artist_id=q.artist_id
    and stories.source_url=q.url and stories.kind<>'support' and ${publicStorySourceSql()}
 ) or exists(
   select 1 from artist_research_candidates c join artist_research_evidence e
     on e.candidate_id=c.id and e.artist_id=c.artist_id
   where c.artist_id=q.artist_id and c.url=q.url and ${original}
 ))))
 and not exists (
   select 1 from (values(q.url),(a.final_url)) links(url)
   where exists(select 1 from artist_research_candidates c
     where c.artist_id=q.artist_id and ${storyPageSql(sql`c.url`)}=${link}
     and not exists (select 1 from artist_research_evidence e where e.candidate_id=c.id
       and e.artist_id=c.artist_id and ${original}))
   or exists(select 1 from artist_vault_sources v
     where v.artist_id=q.artist_id and ${storyPageSql(sql`v.url`)}=${link}
     and (v.file_path is not null or v.origin='upload' or v.content_type='application/pdf'
        or (${publicVaultSourceSql()}) is not true))
 )`;
}
