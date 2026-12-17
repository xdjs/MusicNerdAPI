import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import type { DocSource } from "@/lib/lore/types";
import { vaultSourceRevision } from "@/lib/lore/vaultSourceRevision";
import { hasCurrentPublicSources } from "@/lib/publicLore/hasCurrentPublicSources";

type Evidence = Parameters<typeof vaultSourceRevision>[0];

/**
 * The artist's Lore document, when anyone may read it: the artist has an
 * approved claim, and every cited source is still approved, not private and
 * unchanged. One query reads it all, so a change can't slip in between.
 *
 * @param artistId - The artist.
 * @returns The document, or null when there is none to show; throws on a database error.
 */
export async function getPublicArtistDoc(artistId: string) {
  const [row] = rowsOf(
    await db.execute(sql`
      select d.content,d.sources,d.updated_at::text as "updatedAt",
        coalesce((select jsonb_agg(jsonb_build_object(
          'id',v.id,'url',v.url,'activityId',v.activity_id,'origin',v.origin,
          'publication',v.publication,'extractedText',v.extracted_text,'title',v.title,
          'snippet',v.snippet,'publishedAt',v.published_at,'filePath',v.file_path))
          from artist_vault_sources v where v.artist_id=d.artist_id
            and v.status='approved' and v.publication in ('inherit','public')), '[]'::jsonb) as evidence
      from artist_docs d where d.artist_id=${artistId}::uuid
        and exists(select 1 from artist_claims c where c.artist_id=d.artist_id and c.status='approved')
      limit 1`),
  ) as { content: string; sources: unknown; updatedAt: string | null; evidence: Evidence[] }[];
  if (!row?.content?.trim() || !hasCurrentPublicSources(row.sources, row.evidence)) return null;
  return {
    content: row.content,
    sources: row.sources as DocSource[],
    updatedAt: row.updatedAt,
  };
}
