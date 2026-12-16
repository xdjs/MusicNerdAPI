import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { lockArtistRow } from "@/lib/db/lockArtistRow";
import { reviewAccess } from "./reviewAccess";
import { loadFacts } from "./loadFacts";
import { cursorSchema, receiptSchema, type ReviewInput } from "./schemas";

/** Serialize across all profiles linked to one fact. Re-read current state
 * after the lock. A correction needs a new version before an admin can clear it. */
export async function recordFactReview(userId: string, input: ReviewInput) {
  const { artistId, versionId, eventCount, action, note } = input;
  return db.transaction(async tx => {
    await lockArtistRow(tx, artistId);
    const role = await reviewAccess(tx, userId, artistId, true);
    if (!role || (role !== "admin" && (action === "approve" || action === "withdraw")))
      return 403 as const;
    const [ref] = rowsOf(
      await tx.execute(sql`
    select v.fact_id as id from story_fact_versions v where v.id=${versionId}::uuid
     and (v.artist_id=${artistId}::uuid or v.subjects @> array[${artistId}::uuid])`),
    );
    const fact = cursorSchema.safeParse(ref);
    if (!fact.success) return 404 as const;
    const { id } = fact.data;
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended('story-fact:' || ${id}::text,0))`,
    );
    const { entries } = await loadFacts(tx, { scope: "one", artistId, factId: id });
    const r = entries[0]?.review;
    if (
      !r ||
      r.versionId !== versionId ||
      r.eventCount !== eventCount ||
      r.state === "withdrawn" ||
      (action === "approve" && r.state !== "pending") ||
      (action === "confirm" && r.state !== "pending" && r.state !== "live")
    )
      return 409 as const;
    const [receipt] = rowsOf(
      await tx.execute(sql`
    insert into story_fact_events(fact_id,version_id,actor_id,artist_id,ordinal,action,note)
    select ${id}::uuid,${versionId}::uuid,${userId}::uuid,${artistId}::uuid,${eventCount + 1},${action},${note ?? null}
    where not exists(select 1 from story_fact_versions v where v.fact_id=${id}::uuid and v.revision>
     (select revision from story_fact_versions where id=${versionId}::uuid))
    and not exists(select 1 from story_fact_events e where e.version_id=${versionId}::uuid
      and e.actor_id=${userId}::uuid and e.action=${action})
    on conflict do nothing returning ordinal as "eventCount"`),
    );
    const applied = receiptSchema.safeParse(receipt);
    if (!applied.success) return 409 as const;
    return { id, versionId, eventCount: applied.data.eventCount };
  });
}
