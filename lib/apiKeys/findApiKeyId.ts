import { sql } from "drizzle-orm";
import { hashApiKey } from "@/lib/apiKeys/hashApiKey";
import { isApiKey } from "@/lib/apiKeys/isApiKey";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";

/**
 * The ID of a live API key: names one credential, where its user may hold several.
 *
 * @param key - The raw key.
 * @returns The key's ID, or null when the key is unknown or revoked.
 */
export async function findApiKeyId(key: string): Promise<string | null> {
  if (!isApiKey(key)) return null;
  const [row] = rowsOf(
    await db.execute(sql`
      select id from api_keys where key_hash = ${hashApiKey(key)} and revoked_at is null`),
  ) as { id: string }[];
  return row?.id ?? null;
}
