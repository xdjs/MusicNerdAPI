import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { connectedLatestAccountsSql } from "./connectedLatestAccountsSql";
import type { LatestProvider } from "./types";

/**
 * Artists whose releases from one provider have never been saved, then those
 * last checked longest ago. A saved check is due again after 7 days, a failed
 * one after 1 day.
 *
 * @param provider - The provider.
 * @param limit - The most artists to return.
 * @returns Artist and provider account pairs, never-saved ones first.
 */
export async function listDueLatestSnapshots(
  provider: LatestProvider,
  limit: number,
): Promise<{ artistId: string; accountId: string }[]> {
  const rows = await db.execute<{ artist_id: string; account_id: string }>(sql`
    select c.artist_id, c.account_id from ${connectedLatestAccountsSql()} c
    left join artist_latest_provider_snapshots s
      on s.artist_id=c.artist_id and s.provider=c.provider and s.account_id=c.account_id
    where c.provider=${provider} and (s.artist_id is null or s.last_attempt_at
      < now() - case when s.status='failed' then interval '1 day' else interval '7 days' end)
    order by s.last_attempt_at nulls first, c.artist_id limit ${limit}`);
  return [...rows].map(r => ({ artistId: r.artist_id, accountId: r.account_id }));
}
