import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { Reader } from "./types";
import { storyPageSql } from "./storyPageSql";
import { bindingSchema } from "./schemas";

/** Include all revisions and holds, even when there is no currently eligible rendering. */
export async function loadReviewBindings(tx: Reader, artistIds: string[], urls: string[]) {
  if (!urls.length) return [];
  const ids = sql.join(
    artistIds.map(id => sql`${id}::uuid`),
    sql`,`,
  );
  const rows = rowsOf(
    await tx.execute(sql`
   with candidates as materialized (
     select distinct ${storyPageSql(sql`t.url`)} as page
      from jsonb_array_elements_text(${JSON.stringify([...new Set(urls)])}::jsonb) t(url)
   ), history as (
   select s.id,s.source_url as url,wording.body,'edition' as origin,s.created_at as "createdAt"
    from stories s left join story_editions e on e.story_id=s.id
    cross join lateral (values (s.text),(e.body)) wording(body)
    where s.artist_id in (${ids}) and s.source_url is not null and wording.body is not null
      and (e.story_id is not null or exists(select 1 from story_fact_versions v where v.fact_id=s.id))
   union all
   select v.fact_id,v.packet#>>'{draft,sourceUrl}',wording.body,'fact',v.created_at
    from story_fact_versions v
    cross join lateral (values (v.packet#>>'{draft,body}'),(v.packet#>>'{compact,body}')) wording(body)
    where v.artist_id in (${ids}) and v.packet#>>'{draft,sourceUrl}' is not null and wording.body is not null
   )
   select id,url,body,origin,max("createdAt") as "createdAt" from history
    where ${storyPageSql(sql`history.url`)} in (select page from candidates)
    group by id,url,body,origin limit 8193`),
  );
  if (rows.length > 8192) throw Error("Incomplete review history");
  return rows.map(row => {
    const parsed = bindingSchema.safeParse(row);
    if (!parsed.success) throw Error("Invalid review history");
    return parsed.data;
  });
}
