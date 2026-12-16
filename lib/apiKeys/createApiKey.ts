import { sql } from "drizzle-orm";
import { generateApiKey } from "@/lib/apiKeys/generateApiKey";
import type { ApiKey } from "@/lib/apiKeys/types";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { hashApiKey } from "@/lib/apiKeys/hashApiKey";

/**
 * Makes an API key for a user. Only its SHA-256 is stored, so this is the one
 * time the key is returned.
 *
 * @param userId - The signed-in user, whom the key acts as.
 * @param name - What the key is for.
 * @returns The key and its record.
 */
export async function createApiKey(
  userId: string,
  name: string,
): Promise<{ key: string; apiKey: ApiKey }> {
  const key = generateApiKey();
  const [row] = rowsOf(
    await db.execute(sql`
      insert into api_keys (user_id, name, key_hash)
      values (${userId}::uuid, ${name}, ${hashApiKey(key)})
      returning id, name, created_at`),
  ) as { id: string; name: string; created_at: string }[];
  return {
    key,
    apiKey: { id: row.id, name: row.name, createdAt: new Date(row.created_at).toISOString() },
  };
}
