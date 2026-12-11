import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { UUID } from "@/lib/oauth/const";

/**
 * Revokes one of a user's keys. Another user's key, a revoked or missing one,
 * or a malformed id changes nothing.
 *
 * @param keyId - The key's id.
 * @param userId - The signed-in user.
 */
export async function revokeApiKey(keyId: string, userId: string): Promise<void> {
  if (!UUID.test(keyId)) return;
  await db.execute(sql`
    update api_keys set revoked_at = now()
    where id = ${keyId}::uuid and user_id = ${userId}::uuid and revoked_at is null`);
}
