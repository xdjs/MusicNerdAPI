import { sql } from "drizzle-orm";
import type { ApiKey } from "@/lib/apiKeys/types";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";

/**
 * A user's keys that still work, newest first.
 *
 * @param userId - The signed-in user.
 * @returns Their live keys, and no one else's.
 */
export async function listApiKeys(userId: string): Promise<ApiKey[]> {
  const rows = rowsOf(
    await db.execute(sql`
      select id, name, created_at from api_keys
      where user_id = ${userId}::uuid and revoked_at is null
      order by created_at desc`),
  ) as { id: string; name: string; created_at: string }[];
  return rows.map(r => ({
    id: r.id,
    name: r.name,
    createdAt: new Date(r.created_at).toISOString(),
  }));
}
