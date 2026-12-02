import { queueUnitSync } from "@/lib/units/queueUnitSync";

/**
 * Queues the `unit_sync` that brings the artist's text index in line after a
 * source was approved, rejected or removed. Call after the change commits. The
 * change is already saved, so a failure is logged by artist only, not thrown.
 *
 * @param artistId - The artist whose sources changed.
 * @returns Nothing; never throws.
 */
export async function queueSourceUnitSync(artistId: string): Promise<void> {
  try {
    await queueUnitSync(artistId);
  } catch {
    // The artist only: a failed query's message carries its bound parameters.
    console.warn(`[vault] Could not queue a unit sync for artist ${artistId}`);
  }
}
