import { sql } from "drizzle-orm";
import { z } from "zod";
import type { WriteDb } from "@/lib/db/db";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";
import { storyPageSql } from "@/lib/stories/storyPageSql";

const access = z.object({
  allowed: z.literal(true),
  id: z.uuid().nullable(),
  text: z.string().nullable(),
  hash: z.string().nullable(),
  approved: z.boolean().nullable(),
});

/** Check both links before saving. A pending research page can be held privately until approved. */
export async function articleAccess(
  writer: Pick<WriteDb, "execute">,
  artistId: string,
  url: string,
  finalUrl = url,
) {
  const link = storyPageSql(sql`links.url`);
  const rows = await writer.execute(sql`
 select not exists (
   select 1 from (values(${url}::text),(${finalUrl}::text)) links(url)
   where exists(select 1 from artist_research_candidates c
    where c.artist_id=${artistId}::uuid and ${storyPageSql(sql`c.url`)}=${link}
     and (c.curation not in ('pending','approved') or c.identity is distinct from 'confirmed'))
   or exists(select 1 from artist_vault_sources v
    where v.artist_id=${artistId}::uuid and ${storyPageSql(sql`v.url`)}=${link}
     and (v.file_path is not null or v.origin='upload' or v.content_type='application/pdf'
       or (${publicVaultSourceSql()} or
           (v.origin='research' and v.status='pending' and v.publication<>'private')) is not true))
 ) as allowed,v.id,v.extracted_text as text,md5(v.extracted_text) as hash,${publicVaultSourceSql()} as approved
 from (select 1) x left join artist_vault_sources v on v.artist_id=${artistId}::uuid and v.url=${url}`);
  const result = access.safeParse(rows[0]);
  return result.success ? result.data : null;
}
