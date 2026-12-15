import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import type { Subject } from "../playback/types";

export type Query =
  | { scope: "playback"; subject: Subject }
  | {
      scope: "inbox";
      artistId?: string;
      admin: boolean;
      view: "all" | "flagged" | "pending";
      limit: number;
      before?: string;
    }
  | { scope: "one"; artistId: string; factId: string };
const ids = (values: string[]) =>
  sql.join(
    values.map(v => sql`${v}::uuid`),
    sql`,`,
  );
function scope(q: Query) {
  if (q.scope === "playback") {
    const { artistIds, recordingId, releaseId } = q.subject;
    if (!artistIds.length) throw Error("Missing subject");
    return sql`v.artist_id in (${ids(artistIds)})
     and (v.recording_id is null or v.recording_id=${recordingId}::uuid)
     and (v.release_id is null or v.release_id=${releaseId}::uuid)`;
  }
  if (q.scope === "inbox" && !q.artistId && !q.admin) throw Error("Missing artist");
  const member = q.artistId
    ? sql`(v.artist_id=${q.artistId}::uuid or v.subjects @> array[${q.artistId}::uuid])`
    : sql`true`;
  if (q.scope === "one") return sql`${member} and v.fact_id=${q.factId}::uuid`;
  return sql`${member} ${q.before ? sql`and v.fact_id<${q.before}::uuid` : sql``}
   ${q.view === "flagged" ? sql`and act.action in ('dispute','withdraw')` : sql``}`;
}

/** Latest revision first, even if it is malformed, private or disputed. Older
 * copy must never become eligible again simply because the new row is invalid. */
export async function selectFactRows(tx: Pick<TransactionDb, "execute">, q: Query) {
  const admin = q.scope === "inbox" && q.admin;
  const limit = q.scope === "inbox" ? q.limit : q.scope === "one" ? 1 : 512;
  const raw = rowsOf(
    await tx.execute(sql`
 select v.fact_id as id,v.id as "versionId",v.artist_id as "artistId",v.subjects,
    v.recording_id as "recordingId",v.release_id as "releaseId",v.revision,v.packet,
    to_char(v.valid_until at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "validUntil",
    a.name as "artistName",coalesce(r.title,l.title) as "subjectTitle",
    (v.created_at<=now() and v.valid_until>now() and
      ((v.recording_id is null and v.release_id is null) or exists(
       select 1 from recording_placements p join recording_credits b on b.recording_id=p.recording_id
       where b.role='primary' and b.artist_id=v.artist_id and b.reviewed_at<=now()
         and b.valid_until>now() and b.withdrawn_at is null and p.reviewed_at<=now()
         and p.valid_until>now() and p.withdrawn_at is null
         and musicnerd_private.story_billing_complete(p.recording_id)
         and (p.recording_id=v.recording_id or p.release_id=v.release_id)))) as "scopeActive",
    coalesce((select max(e.ordinal) from story_fact_events e where e.fact_id=v.fact_id),0) as "eventCount",
    act.action as decision,act.version_id as "decisionVersion",
    ${
      admin
        ? sql`(select e.note from story_fact_events e where e.fact_id=v.fact_id and e.action='dispute'
       order by e.ordinal desc limit 1)`
        : sql`null::text`
    } as "lastReport",
    case when au.cohort is not null then jsonb_build_object(
     'cohort',au.cohort,'trials',au.trials,'failures',au.failures) end as audit,
    case when c.id is not null then jsonb_build_object(
      'creditId',c.id,'recordingId',c.recording_id,'linkedArtistId',c.artist_id,'role',c.role,
      'creditedAs',c.credited_as,'roleAsPrinted',c.role_as_printed,'sourceUrl',c.source_url,
      'reviewedAt',to_char(c.reviewed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) end as "activeCredit"
 from story_fact_versions v join artists a on a.id=v.artist_id
 left join music_recordings r on r.id=v.recording_id
 left join music_releases l on l.id=v.release_id
 left join lateral (select e.action,e.version_id from story_fact_events e where e.fact_id=v.fact_id
    and e.action in ('dispute','withdraw','approve') order by e.ordinal desc limit 1) act on true
 left join story_fact_audits au on v.packet->>'type'='story' and au.reviewed_at<=now() and au.valid_until>now()
    and au.cohort=concat_ws(':','v1',v.packet->>'pipeline',v.packet->>'language',v.packet#>>'{gate,authority}',
      v.packet#>>'{draft,attribution}',v.packet#>>'{draft,kind}',
      case when v.recording_id is not null then 'recording' when v.release_id is not null then 'release' else 'artist' end,
      case when v.packet->'compact' is not null then 'paired' else v.packet->>'format' end)
 left join recording_credits c on v.packet->>'type'='credit' and c.recording_id=v.recording_id
    and c.id::text=v.packet#>>'{entry,creditId}' and c.reviewed_at<=now() and c.valid_until>now() and c.withdrawn_at is null
   and (v.packet#>>'{evidence,type}'='vault' or exists(select 1 from recording_placements link
     where link.recording_id=c.recording_id and link.source_url=c.source_url and link.reviewed_at<=now()
     and link.valid_until>now() and link.withdrawn_at is null
     and musicnerd_private.story_billing_complete(link.recording_id)))
 where ${scope(q)}
   and not exists(select 1 from story_fact_versions newer where newer.fact_id=v.fact_id and newer.revision>v.revision)
 order by ${q.scope === "playback" ? sql`v.created_at desc,` : sql``} v.fact_id desc limit ${limit + 1}`),
  );
  return { raw, limit, admin };
}
