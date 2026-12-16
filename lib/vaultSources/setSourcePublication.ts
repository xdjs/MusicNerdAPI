import { sql } from "drizzle-orm";
import { recordArtistActivity } from "@/lib/activity/recordArtistActivity";
import { db } from "@/lib/db/db";
import { lockArtistRow } from "@/lib/db/lockArtistRow";
import { rowsOf } from "@/lib/db/rowsOf";
import type { SourcePublicationBody } from "@/lib/vaultSources/validateSourcePublicationBody";

type Decision = SourcePublicationBody & { artistId: string; sourceId: string; userId: string };

/**
 * Applies an admin's publication decision to the approved source revision it
 * was made on. Nothing else changes: no ownership, onboarding or research.
 *
 * @param decision - The artist, source, acting admin, value and expected revision.
 * @returns Whether it changed and the source's revision after, or null when the
 *   source changed since `expectedUpdatedAt` or isn't approved. Throws when the
 *   caller is no longer an admin.
 */
export async function setSourcePublication(decision: Decision) {
  const { artistId, sourceId, userId, publication, expectedUpdatedAt } = decision;
  return db.transaction(async tx => {
    const [admin] = rowsOf(
      await tx.execute(sql`select is_admin from users where id=${userId}::uuid for share`),
    ) as Array<{ is_admin: boolean }>;
    if (!admin?.is_admin) throw new Error("Admin access required");
    await lockArtistRow(tx, artistId);
    const [source] = rowsOf(
      await tx.execute(sql`
        select publication, updated_at::text as updated_at from artist_vault_sources
        where id=${sourceId}::uuid and artist_id=${artistId}::uuid and status='approved'
          and updated_at is not distinct from ${expectedUpdatedAt}::timestamptz for update`),
    ) as Array<{ publication: string; updated_at: string | null }>;
    if (!source) return null;
    if (source.publication === publication)
      return { changed: false, publication, updatedAt: source.updated_at };
    const [updated] = rowsOf(
      await tx.execute(sql`
        update artist_vault_sources set publication=${publication}, updated_at=now()
        where id=${sourceId}::uuid and artist_id=${artistId}::uuid returning updated_at::text as updated_at`),
    ) as Array<{ updated_at: string }>;
    const trigger = `admin_publication:${source.publication}->${publication}`;
    await recordArtistActivity(
      artistId,
      `source_publication_${publication}`,
      { userId, sourceId, trigger },
      tx,
    );
    return { changed: true, publication, updatedAt: updated.updated_at };
  });
}
