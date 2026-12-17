import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicStorySourceSql } from "../publicStorySourceSql";

const row = z.object({
  headline: z.string(),
  text: z.string(),
  proof: z.string().nullish().catch(undefined),
});

/** Only current public cards count. Each receipt belongs to the row actually
 * inserted. Rejected or withdrawn copy must not enter a new model request. */
export async function artistStoryHistory(artistId: string) {
  const rows = rowsOf(
    await db.execute(sql`
  with receipts as (
   select marker.key as id,marker.value as proof
   from artist_research_jobs j
   cross join lateral jsonb_each_text(
     case when jsonb_typeof(j.state->'storyEvidence')='object'
          then j.state->'storyEvidence' else '{}'::jsonb end
   ) marker
   where j.artist_id=${artistId}::uuid and j.kind='stories_generate' and j.status='done'
  )
  select stories.headline,stories.text,r.proof from stories
  left join receipts r on r.id=stories.id::text
  where stories.artist_id=${artistId}::uuid and stories.track_key is null
   and stories.album_key is null and stories.kind in ('artist','discovery')
   and ${publicStorySourceSql()}
  order by stories.created_at desc
 `),
  );
  return rows.flatMap(x => {
    const v = row.safeParse(x);
    if (!v.success) return [];
    const { headline, text, proof } = v.data;
    return [{ headline, text, ...(proof ? { proof } : {}) }];
  });
}
