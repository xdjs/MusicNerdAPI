import { sql } from "drizzle-orm";
import { rowsOf } from "@/lib/db/rowsOf";
import type { TransactionDb } from "@/lib/ownership/types";

/**
 * Reads a saved bio's private lineage. Call only after the caller has locked
 * the artist and authorized the write.
 *
 * @param tx - The open transaction.
 * @param versionId - The saved bio.
 * @returns The lineage, or null when it has none.
 */
export async function readBioVersionProvenance(
  tx: Pick<TransactionDb, "execute">,
  versionId: string,
): Promise<unknown> {
  const [row] = rowsOf(
    await tx.execute(
      sql`select provenance from mn_private.artist_bio_version_provenance where version_id=${versionId}::uuid`,
    ),
  ) as { provenance: unknown }[];
  return row?.provenance ?? null;
}
