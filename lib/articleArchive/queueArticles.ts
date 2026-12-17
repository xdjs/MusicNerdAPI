import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import type { StoryTarget } from "@/lib/stories/types";
import { archiveUrl } from "./archiveUrl";

/** Only enqueue URLs. A listener's track or album is a hint, never proof of a match. */
export async function queueArticles(artistId: string, urls: string[], target?: StoryTarget) {
  const links = [...new Set(urls.map(url => archiveUrl(url)).filter(x => x !== null))].sort();
  if (!links.length) return;
  const topics = (["track", "album"] as const).flatMap(kind => {
    const name = target?.[kind]?.trim();
    return name && name.length <= 300 ? [{ kind, name }] : [];
  });
  const values = sql.join(
    links.map(link => sql`(${artistId}::uuid,${link},${JSON.stringify(topics)}::jsonb)`),
    sql`,`,
  );
  try {
    await db.execute(sql`
 insert into mn_private.article_queue as q(artist_id,url,requested)
 values ${values}
 on conflict(artist_id,url) do update set
 requested=(select coalesce(jsonb_agg(topic),'[]'::jsonb)
   from (select distinct topic from jsonb_array_elements(q.requested || excluded.requested) x(topic)
         order by topic limit 64) hints),
 status='pending',attempts=0,due_at=now(),updated_at=now()
 where q.status<>'running' and (q.updated_at<now()-interval '7 days'
    or (not q.requested @> excluded.requested and jsonb_array_length(q.requested)<64))`);
  } catch {
    console.warn("[archive] Could not enqueue articles");
  }
}
