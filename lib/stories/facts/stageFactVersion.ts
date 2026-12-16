import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { stageSchema, cursorSchema, type FactPacket } from "./schemas";

// Limit collisions to a single subject. A restarted ingestion cannot shed a
// dispute by assigning a fresh fact ID to the same credit or passage.
function repeatedEvidence(packet: FactPacket) {
  if (packet.type === "credit") {
    const e = packet.entry;
    return sql`(v.packet#>>'{entry,creditId}'=${e.creditId} or
    (v.packet#>>'{entry,role}'=${e.role} and
      lower(v.packet#>>'{entry,creditedAs}')=lower(${e.creditedAs}::text)))`;
  }
  const d = packet.draft;
  return sql`((v.packet#>>'{draft,sourceUrl}'=${d.sourceUrl}
    or v.packet#>>'{draft,sourceId}'=${d.sourceId})
    and regexp_replace(v.packet#>>'{draft,excerpt}','[[:space:]]+',' ','g')
      =regexp_replace(${d.excerpt}::text,'[[:space:]]+',' ','g'))
   or (v.packet#>>'{draft,body}'=${d.body} and v.packet#>>'{draft,headline}'=${d.headline})`;
}

/**
 * Private ingestion in a separately authorized worker only. No HTTP caller,
 * model, artist or application role can write a packet, a score or an audit.
 * Use a stable factId across rewrites, even when its proof has been replaced.
 * This stores an input. Live evidence and review decisions are rechecked at read time.
 */
export async function stageFactVersion(
  value: unknown,
): Promise<"invalid" | "unchanged" | "staged"> {
  const parsed = stageSchema.safeParse(value);
  if (!parsed.success || Date.parse(parsed.data.validUntil) <= Date.now()) return "invalid";
  const {
    factId,
    versionId,
    previousRevision,
    artistId,
    subjects,
    recordingId,
    releaseId,
    packet,
    validUntil,
  } = parsed.data;
  const mentioned = subjects.length
    ? sql`array[${sql.join(
        subjects.map(id => sql`${id}::uuid`),
        sql`,`,
      )}]`
    : sql`'{}'::uuid[]`;
  return db.transaction(
    async tx => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended('story-fact:' || ${factId}::text,0))`,
      );
      const scope = recordingId
        ? sql`v.recording_id=${recordingId}::uuid`
        : releaseId
          ? sql`v.release_id=${releaseId}::uuid`
          : sql`v.artist_id=${artistId}::uuid and v.release_id is null and v.recording_id is null`;
      // Acquire before reading existing rows. READ COMMITTED must see the winner
      // of a simultaneous first submission even when it used a different ID.
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended('story-evidence:' || ${recordingId ?? releaseId ?? artistId}::text,0))`,
      );
      const [saved] = rowsOf(
        await tx.execute(sql`
    with prior as (select * from story_fact_versions where fact_id=${factId}::uuid order by revision desc limit 1)
    insert into story_fact_versions(id,fact_id,revision,artist_id,subjects,recording_id,release_id,packet,valid_until)
    select ${versionId}::uuid,${factId}::uuid,${previousRevision + 1},${artistId}::uuid,${mentioned},
      ${recordingId}::uuid,${releaseId}::uuid,${JSON.stringify(packet)}::jsonb,${validUntil}::timestamptz
    where ${validUntil}::timestamptz>now()
      and (select count(*) from artists a where a.id=any(${mentioned}))=${subjects.length}
      and coalesce((select revision from prior),0)=${previousRevision}
      and (${previousRevision}=0 or exists(
        select 1 from prior p where p.artist_id=${artistId}::uuid
         and p.recording_id is not distinct from ${recordingId}::uuid
         and p.release_id is not distinct from ${releaseId}::uuid
         and p.packet->>'type'=${packet.type} and p.subjects <@ ${mentioned}))
      and not exists(select 1 from stories where id=${factId}::uuid)
      and not exists(select 1 from story_fact_versions v where v.fact_id<>${factId}::uuid
        and ${scope} and v.packet->>'type'=${packet.type} and (${repeatedEvidence(packet)}))
    on conflict do nothing returning id`),
      );
      return cursorSchema.safeParse(saved).data?.id === versionId ? "staged" : "unchanged";
    },
    { isolationLevel: "read committed" },
  );
}
