import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { connectedLatestAccountsSql } from "./connectedLatestAccountsSql";
import type { LatestProvider, LatestProviderItem } from "./types";

/**
 * Save one provider check outside any research job. Writes nothing if the
 * artist no longer has this account connected. A failed check keeps the same
 * account's last good items.
 *
 * @param artistId - The artist.
 * @param provider - The provider that was checked.
 * @param accountId - The account that was checked.
 * @param items - What the provider returned, or null when the check failed.
 */
export async function saveLatestSnapshot(
  artistId: string,
  provider: LatestProvider,
  accountId: string,
  items: LatestProviderItem[] | null,
): Promise<void> {
  const status = items ? "checked" : "failed";
  await db.execute(sql`
    insert into artist_latest_provider_snapshots as s
      (artist_id,provider,account_id,items,checked_at,last_attempt_at,status)
    select c.artist_id,c.provider,c.account_id,${JSON.stringify(items ?? [])}::jsonb,
      case when ${status}::text='checked' then now() end,now(),${status}::text
    from ${connectedLatestAccountsSql()} c
    where c.artist_id=${artistId}::uuid and c.provider=${provider} and c.account_id=${accountId}
    on conflict (artist_id,provider) do update set
      items=case when excluded.status='checked' or s.account_id<>excluded.account_id
        then excluded.items else s.items end,
      checked_at=case when excluded.status='checked' or s.account_id<>excluded.account_id
        then excluded.checked_at else s.checked_at end,
      account_id=excluded.account_id,last_attempt_at=excluded.last_attempt_at,status=excluded.status`);
}
