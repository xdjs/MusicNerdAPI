import { ENGLISH_STOPWORDS } from "@/lib/units/types";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { publicArticleSql } from "./publicArticleSql";

const hit = z.object({
  units: z.number().int().positive(),
  id: z.uuid(),
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  url: z.string().refine(s => !!publicKnowledgeUrl(s)),
  title: z.string().trim().min(1).max(300),
  passage: z.string().min(1).max(2000),
});

/** Keyword search spans the full article. Only matching passages enter the chat turn. */
export async function searchArticles(artistId: string, query: string, names: string[] = []) {
  const words = (query.toLowerCase().match(/[\p{L}\p{N}]{2,48}/gu) ?? []).filter(
    w => !ENGLISH_STOPWORDS.has(w),
  );
  const artist = new Set(names.flatMap(name => name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []));
  const keywords = words.filter(w => !artist.has(w));
  if (!keywords.length) return [];
  const term = [...new Set(keywords)].slice(0, 12).join(" | ");
  const matches = await db.execute(sql`
 with search as (select to_tsquery('simple',${term}) as phrase)
 select a.id,a.digest,q.url,a.title,p.body as passage,
 (select count(*)::int from mn_private.article_passages x where x.edition_id=a.id) as units
 from mn_private.article_queue q join mn_private.article_editions a on a.queue_id=q.id
 join mn_private.article_passages p on p.edition_id=a.id cross join search
 where q.artist_id=${artistId}::uuid and p.terms @@ search.phrase and ${publicArticleSql()}
 order by ts_rank(p.terms, search.phrase) desc,a.captured_at desc,p.ordinal limit 4`);
  return rowsOf(matches).flatMap(value => {
    const x = hit.safeParse(value);
    return x.success ? [x.data] : [];
  });
}
