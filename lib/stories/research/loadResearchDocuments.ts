import type { TransactionDb } from "@/lib/ownership/types";
import { publicTextVaultSourceSql } from "@/lib/sourcePublication/publicTextVaultSourceSql";
import { publicSocialPostSql } from "@/lib/sourcePublication/publicSocialPostSql";
import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import { currentStorySourcesSql } from "../playback/currentStorySourcesSql";
import type { ResearchTarget } from "./types";
import { sourceRefSchema } from "./schemas";

// A bounded shortlist of IDs only. The *same* publication check as playback must
// still succeed before original text can enter a private evidence packet.
function shortlist(artists: ReturnType<typeof sql>, target: ResearchTarget) {
  const slug = (text?: string) => text?.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") || null;
  const track = slug(target.recording?.title);
  const release = slug(target.release?.title);
  return sql`
  with documents as (
    select v.id,v.artist_id,'vault' as kind,concat_ws(' ',left(v.title,1000),left(v.extracted_text,10000)) as body,v.updated_at as observed
    from artist_vault_sources v where v.artist_id in (${artists})
      and ${publicTextVaultSourceSql()}
      and v.file_path is null and v.extracted_text is not null
    union all
    select s.id,s.artist_id,'social',left(s.caption,10000),s.posted_at
    from artist_social_posts s where s.artist_id in (${artists}) and s.platform='instagram'
     and ${publicSocialPostSql()} and s.caption is not null
  ), leads as (
    select id,kind,artist_id,observed,regexp_replace(lower(body),'[^[:alnum:]]','','g') as words from documents
  ), pool as (
    select id,kind,artist_id,observed,case when strpos(words,${track}::text)>0 then 0
       when strpos(words,${release}::text)>0 then 1 else 2 end as priority from leads
  ), ordered as (
    select *,row_number() over(partition by kind,artist_id,priority order by observed desc nulls last,id) as rn from pool
  )
  select id from ordered where rn<=12 order by rn,priority,kind,observed desc nulls last,id limit 96`;
}

export async function loadResearchDocuments(
  tx: Pick<TransactionDb, "execute">,
  ids: ReturnType<typeof sql>,
  target: ResearchTarget,
) {
  const artistIds = target.artists.map(a => a.id);
  const candidates = rowsOf(await tx.execute(shortlist(ids, target)));
  const refs = candidates.flatMap(c => {
    const s = sourceRefSchema.safeParse(c);
    return s.success ? [s.data.id] : [];
  });
  const documents = refs.length
    ? rowsOf(await tx.execute(currentStorySourcesSql(artistIds, refs)))
    : [];
  const order = new Map(refs.map((id, index) => [id, index]));
  documents.sort((a, b) => {
    const x = sourceRefSchema.safeParse(a),
      y = sourceRefSchema.safeParse(b);
    return (
      (x.success ? (order.get(x.data.id) ?? Infinity) : Infinity) -
      (y.success ? (order.get(y.data.id) ?? Infinity) : Infinity)
    );
  });
  return documents;
}
