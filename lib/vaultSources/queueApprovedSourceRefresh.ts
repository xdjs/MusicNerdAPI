import { queueLoreRefresh } from "@/lib/research/queueLoreRefresh";
import type { VaultSource } from "@/lib/vault/types";
import { queueSourceUnitSync } from "@/lib/vaultSources/queueSourceUnitSync";

/**
 * Indexes and starts a Lore refresh for a newly added source that was approved at once.
 * The source is already saved, so a failed enqueue becomes a warning, not an error.
 *
 * @param source - The saved source.
 * @param claimId - The claim generation read before the save.
 * @param userId - The editor who added it.
 * @returns A warning for the caller when the refresh could not start, else undefined.
 */
export async function queueApprovedSourceRefresh(
  source: VaultSource,
  claimId: string | null,
  userId: string,
): Promise<string | undefined> {
  if (source.status !== "approved") return undefined;
  await queueSourceUnitSync(source.artistId);
  try {
    await queueLoreRefresh(source.artistId, claimId, { userId, trigger: "source_submission" });
    return undefined;
  } catch (error) {
    console.error("[knowledge/sources] Source saved; Lore enqueue failed", error);
    return "Source saved and approved, but the Lore refresh could not start. Use Look again to retry; do not add the source again.";
  }
}
