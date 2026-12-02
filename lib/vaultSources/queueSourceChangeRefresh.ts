import { queueLoreRefresh } from "@/lib/research/queueLoreRefresh";
import { queueSourceUnitSync } from "@/lib/vaultSources/queueSourceUnitSync";

/**
 * Queues the work a source change calls for: re-indexing the artist's text and a
 * Lore refresh. The change is already saved, so a failed enqueue is logged, not
 * reported: Look again retries the refresh.
 *
 * @param artistId - The artist.
 * @param expectedClaimId - The claim the change was made under.
 * @param userId - Who made the change.
 * @returns Nothing; never throws.
 */
export async function queueSourceChangeRefresh(
  artistId: string,
  expectedClaimId: string | null,
  userId: string,
): Promise<void> {
  await queueSourceUnitSync(artistId);
  try {
    await queueLoreRefresh(artistId, expectedClaimId, { userId, trigger: "source_change" });
  } catch (error) {
    console.error("[vault] Source saved but Lore enqueue failed", error);
  }
}
