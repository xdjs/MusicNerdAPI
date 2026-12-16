import type { LatestProviderItem } from "./types";

/**
 * Whether items are within the snapshot table's own limits.
 *
 * @param items - A provider's items.
 * @returns False when the table would reject them.
 */
export function fitsLatestSnapshot(items: LatestProviderItem[]): boolean {
  return items.length <= 50 && Buffer.byteLength(JSON.stringify(items)) <= 350_000;
}
