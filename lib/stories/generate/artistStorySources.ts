import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicKnowledgeUrl } from "@/lib/knowledge/publicKnowledgeUrl";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";
import { vaultSourceRevisionSql } from "@/lib/sourcePublication/vaultSourceRevisionSql";
import type { ArtistDocument } from "./types";

const source = z.object({
  id: z.uuid(),
  url: z.string(),
  title: z.string().nullable(),
  image: z.string().nullable(),
  revision: z.string(),
  text: z.string(),
  locator: z.string().nullable(),
});

/** Use current public pages, even without a Lore citation. A missing or stale
 * PDF index falls back to the current extracted document, never stale pages. */
export async function artistStorySources(artistId: string): Promise<ArtistDocument[]> {
  const rows = rowsOf(
    await db.execute(sql`
    select v.id,v.url,v.title,v.og_image as image,${vaultSourceRevisionSql()} as revision,
      u.locator,coalesce(u.text,v.extracted_text) as text
    from artist_vault_sources v
    left join source_units u on v.content_type='application/pdf'
      and u.artist_id=v.artist_id and u.source_kind='vault' and u.source_id=v.id
      and u.source_revision=${vaultSourceRevisionSql()}
    where v.artist_id=${artistId}::uuid and ${publicVaultSourceSql()}
    order by v.created_at desc,v.id,u.unit_index
  `),
  );
  return rows.flatMap(row => {
    const parsed = source.safeParse(row);
    if (!parsed.success) return [];
    const { id, url, title, image, revision, text, locator } = parsed.data;
    if (!publicKnowledgeUrl(url) || !text.trim()) return [];
    return [
      {
        url,
        title: title ?? "",
        image: image ? publicKnowledgeUrl(image) : null,
        text,
        vault: { sourceId: id, revision },
        ...(locator ? { locator } : {}),
      },
    ];
  });
}
