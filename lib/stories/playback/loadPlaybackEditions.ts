import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";
import { currentStorySourcesSql } from "./currentStorySourcesSql";
import { editionSchema, playbackSourceSchema } from "./schemas";
import { verifyEdition } from "./verifyEdition";
import type { Subject, VerifiedEdition } from "./types";

/** Do not return a partial inventory as a coverage decision. */
export async function loadPlaybackEditions(
  tx: Pick<TransactionDb, "execute">,
  subject: Subject,
): Promise<VerifiedEdition[]> {
  if (!subject.artistIds.length) return [];
  const artists = sql.join(
    subject.artistIds.map(id => sql`${id}::uuid`),
    sql`,`,
  );
  const raw = rowsOf(
    await tx.execute(sql`
   select s.id as "storyId",s.artist_id as "artistId",s.kind,s.headline as "originalHeadline",
    s.text as "originalBody",s.source_title as "sourceTitle",s.source_url as "sourceUrl",
    s.image_url as "imageUrl",s.cta_label as "ctaLabel",s.cta_url as "ctaUrl",
    e.format,e.headline,e.body,e.recording_id as "recordingId",e.release_id as "releaseId",
    e.source_kind as "sourceKind",e.source_id as "sourceId",e.source_revision as "sourceRevision",
    e.excerpt,e.display_cleared as "displayCleared",e.review_digest as "reviewDigest",
    e.withdrawn_at is not null as withdrawn,
    to_char(e.valid_until at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "validUntil"
   from stories s join story_editions e on e.story_id=s.id
   where s.artist_id in (${artists}) and s.kind <> 'support'
     and not exists(select 1 from story_fact_versions f where f.fact_id=s.id)
     and (e.recording_id is null or e.recording_id=${subject.recordingId}::uuid)
     and (e.release_id is null or e.release_id=${subject.releaseId}::uuid)
     and e.display_cleared and e.review_digest is not null and e.withdrawn_at is null and e.valid_until>now()
   order by s.created_at desc,s.id,e.format limit 513`),
  );
  if (raw.length > 512) throw new Error("Playback inventory exceeds read bound");
  const rows = raw.flatMap(value => {
    const item = editionSchema.safeParse(value);
    return item.success ? [item.data] : [];
  });
  if (!rows.length) return [];
  const ids = [...new Set(rows.map(r => r.sourceId))];
  const documents = rowsOf(await tx.execute(currentStorySourcesSql(subject.artistIds, ids)));
  const sources = new Map(
    documents.flatMap(d => {
      const parsed = playbackSourceSchema.safeParse(d);
      return parsed.success
        ? [[parsed.data.sourceKind + ":" + parsed.data.id, parsed.data] as const]
        : [];
    }),
  );
  return rows.flatMap(r => {
    const approved = verifyEdition(r, sources.get(r.sourceKind + ":" + r.sourceId));
    return approved ? [approved] : [];
  });
}
