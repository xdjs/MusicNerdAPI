import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { hashToken } from "@/lib/oauth/hashToken";

/**
 * The user an API key acts as. Checked against the database on every call, so
 * a revoked key stops working at once.
 *
 * @param key - The raw key.
 * @returns The user id, or null when the key is unknown or revoked.
 */
export async function findUserIdByApiKey(key: string): Promise<string | null> {
  const [row] = rowsOf(
    await db.execute(sql`
      select user_id from api_keys where key_hash = ${hashToken(key)} and revoked_at is null`),
  ) as { user_id: string }[];
  return row?.user_id ?? null;
}
