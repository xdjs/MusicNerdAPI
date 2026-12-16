import { DUE_SNAPSHOTS_PER_TICK, SNAPSHOT_RESERVE_MS } from "./const";
import { fetchLatestProviderItems } from "./fetchLatestProviderItems";
import { fitsLatestSnapshot } from "./fitsLatestSnapshot";
import { getLatestProviderFailure } from "./getLatestProviderFailure";
import { isProviderRefusal } from "./isProviderRefusal";
import { listDueLatestSnapshots } from "./listDueLatestSnapshots";
import { saveLatestSnapshot } from "./saveLatestSnapshot";
import type { LatestProvider, LatestProviderItem } from "./types";

/**
 * Check one provider for the artists due a check, one request at a time. Stops
 * without saving when the provider refuses us, so no artist is marked failed
 * for a rate limit.
 *
 * @param provider - The provider.
 * @param deadline - When the tick must stop, in epoch milliseconds.
 * @returns How many artists were saved.
 */
export async function refreshDueLatestSnapshots(
  provider: LatestProvider,
  deadline: number,
): Promise<number> {
  let saved = 0;
  for (const due of await listDueLatestSnapshots(provider, DUE_SNAPSHOTS_PER_TICK)) {
    if (Date.now() > deadline - SNAPSHOT_RESERVE_MS) break;
    let items: LatestProviderItem[] | null = null;
    try {
      const fetched = await fetchLatestProviderItems(provider, due.accountId);
      if (fitsLatestSnapshot(fetched)) items = fetched;
    } catch (error) {
      const failure = getLatestProviderFailure(error);
      console.warn("[latest/due]", { provider, ...failure });
      if (isProviderRefusal(failure)) break;
    }
    await saveLatestSnapshot(due.artistId, provider, due.accountId, items);
    saved++;
  }
  return saved;
}
