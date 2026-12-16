import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";

const RECENT = "profile_recent_";
const LORE = "profile_lore_";

/**
 * The public pages that profile interview questions were asked about. A recent
 * question carries its url in its key; a Lore question names an approved
 * public source, and an uploaded file is never linked.
 *
 * @param artistId - The artist.
 * @param keys - The stored question keys.
 * @returns Key and url pairs.
 */
export async function profileKeyUrls(
  artistId: string,
  keys: string[],
): Promise<[string, string][]> {
  const recent = keys
    .filter(k => k.startsWith(RECENT))
    .map((k): [string, string] => [
      k,
      Buffer.from(k.slice(RECENT.length), "base64url").toString("utf8"),
    ]);
  const lore = keys.filter(k => k.startsWith(LORE)).map(k => k.slice(LORE.length));
  if (!lore.length) return recent;
  const rows = await db.execute<{ id: string; url: string }>(sql`
    select id, url from artist_vault_sources v where artist_id=${artistId}::uuid and status='approved'
      and file_path is null and ${publicVaultSourceSql()}
      and id::text in (${sql.join(
        lore.map(id => sql`${id}`),
        sql`, `,
      )})`);
  return [...recent, ...[...rows].map((r): [string, string] => [`${LORE}${r.id}`, r.url])];
}
