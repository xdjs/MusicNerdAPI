import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { articleClaimSchema } from "./types";

/** A stale worker cannot publish after its lease has been reclaimed. */
export async function claimArticle() {
  const rows = await db.execute(sql`
 with expired as (
 update mn_private.article_queue set status='unavailable',lease=null,updated_at=now()
 where status='running' and due_at<=now() and attempts>=3
 ), pick as (
 select id from mn_private.article_queue
 where status in ('pending','running') and due_at<=now() and attempts<3
 order by due_at,id limit 1 for update skip locked
 )
 update mn_private.article_queue q set status='running',lease=gen_random_uuid(),
 attempts=attempts+1,due_at=now()+interval '3 minutes',updated_at=now()
 from pick where pick.id=q.id returning q.id,q.url,q.artist_id as "artistId",q.requested,q.lease`);
  return rows[0] ? articleClaimSchema.parse(rows[0]) : null;
}
