import { vaultSourceRevisionSql } from "@/lib/sourcePublication/vaultSourceRevisionSql";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicArticleSql } from "./publicArticleSql";
import type { ArtistDocument } from "@/lib/stories/generate/types";

const edition = z.object({
  url: z.string(),
  vault: z.uuid(),
  body: z.string(),
  originalRevision: z.string(),
  sourceId: z.uuid(),
  revision: z.string().length(64),
});

/** Expand an approved public page in memory only. Never substitute for a PDF,
 * another source with the same name or a page whose original has changed. */
export async function articleStorySources(
  artistId: string,
  pages: ArtistDocument[],
): Promise<ArtistDocument[]> {
  const ids = pages.flatMap(p => (p.vault && !p.locator ? [p.vault.sourceId] : []));
  if (!ids.length) return pages;
  try {
    const found = await db.execute(sql`
   with eligible as (
    select q.url,a.vault_id as vault,a.id as "sourceId",a.digest as revision,a.body,
    ${vaultSourceRevisionSql("src")} as "originalRevision",
    sum(octet_length(a.body)) over (order by a.captured_at desc,a.id) as used
    from mn_private.article_editions a join mn_private.article_queue q on q.id=a.queue_id
    join artist_vault_sources src on src.id=a.vault_id
    where q.artist_id=${artistId}::uuid and a.proof='vault'
    and a.vault_id in (${sql.join(
      ids.map(id => sql`${id}::uuid`),
      sql`,`,
    )}) and ${publicArticleSql()}
   ) select * from eligible where used<=12582912`);
    const byVault = new Map(
      rowsOf(found).flatMap(row => {
        const r = edition.safeParse(row);
        return r.success ? [[r.data.vault, r.data] as const] : [];
      }),
    );
    return pages.map(p => {
      if (!p.vault || p.locator) return p;
      const match = byVault.get(p.vault.sourceId);
      if (
        !match ||
        match.url !== p.url ||
        match.originalRevision !== p.vault.revision ||
        match.body === p.text
      )
        return p;
      return {
        ...p,
        text: match.body,
        article: { sourceId: match.sourceId, revision: match.revision },
      };
    });
  } catch {
    console.warn("[archive] Keeping original public story sources");
    return pages;
  }
}
