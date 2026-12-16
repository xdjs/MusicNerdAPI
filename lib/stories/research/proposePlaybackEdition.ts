import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import { getActiveArtistOperation } from "@/lib/ownership/getActiveArtistOperation";
import { withScopedArtistWrite } from "@/lib/ownership/withScopedArtistWrite";
import { currentStorySourcesSql } from "../playback/currentStorySourcesSql";
import { isPlaybackSource } from "../playback/isPlaybackSource";
import { proposalSchema } from "./schemas";

/**
 * Attach pending evidence to an existing, independently published story.
 * New draft copy stays private. Requires an active worker ownership scope.
 * This operation can neither change a public story nor clear an edition.
 */
export async function proposePlaybackEdition(
  value: unknown,
): Promise<"invalid" | "unchanged" | "proposed"> {
  const proposal = proposalSchema.safeParse(value);
  if (!proposal.success) return "invalid";
  const { candidate: c, storyId, validUntil } = proposal.data;
  const op = getActiveArtistOperation();
  if (!op || op.artistId !== c.artistId || Date.parse(validUntil) <= Date.now()) return "invalid";
  if (
    !isPlaybackSource({
      sourceKind: c.sourceKind,
      artistId: c.artistId,
      attribution: c.attribution,
      document: c.excerpt,
      url: c.sourceUrl,
      id: c.sourceId,
      revision: c.sourceRevision,
    })
  )
    return "invalid";
  const source = currentStorySourcesSql([c.artistId], [c.sourceId]);
  return withScopedArtistWrite(c.artistId, async tx => {
    const rows = rowsOf(
      await tx.execute(sql`
  with originals as (${source})
  insert into story_editions (story_id,format,headline,body,recording_id,release_id,
    source_kind,source_id,source_revision,excerpt,valid_until)
   select s.id,'standard',s.headline,s.text,${c.recordingId}::uuid,${c.releaseId}::uuid,
      o."sourceKind",o.id,o.revision,${c.excerpt},${validUntil}::timestamptz
   from stories s join originals o on o."artistId"=s.artist_id and o.url=s.source_url
   where s.id=${storyId}::uuid and s.artist_id=${c.artistId}::uuid and s.kind=${c.kind}
     and s.headline=${c.headline} and s.text=${c.body} and o.url=${c.sourceUrl}
     and o."sourceKind"=${c.sourceKind} and o.attribution=${c.attribution}
     and o.revision=${c.sourceRevision} and position(${c.excerpt} in o.document)>0
     and ${validUntil}::timestamptz>now()
     and ((${c.recordingId}::uuid is null and ${c.releaseId}::uuid is null) or exists (
       select 1 from recording_credits cr join recording_placements p on p.recording_id=cr.recording_id
       where cr.artist_id=s.artist_id and cr.role='primary'
       and cr.withdrawn_at is null and cr.reviewed_at<=now() and cr.valid_until>now()
       and p.withdrawn_at is null and p.reviewed_at<=now() and p.valid_until>now()
       and (p.recording_id=${c.recordingId}::uuid or p.release_id=${c.releaseId}::uuid)
     ))
    on conflict (story_id,format) do nothing returning story_id as "storyId"`),
    );
    return rows.length === 1 ? "proposed" : "unchanged";
  });
}
