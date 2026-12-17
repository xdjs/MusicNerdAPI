import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";

/**
 * The artist's sources that may be shown in full to anyone.
 *
 * @param artistId - The artist.
 * @returns Their ids; throws on a database error.
 */
export async function getPublicSourceIds(artistId: string): Promise<Set<string>> {
  const rows = rowsOf(
    await db.execute(
      sql`select v.id from artist_vault_sources v where v.artist_id=${artistId}::uuid and ${publicVaultSourceSql()}`,
    ),
  ) as { id: string }[];
  return new Set(rows.map(row => row.id));
}
