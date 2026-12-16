import { websiteDestinationKey } from "@/lib/sources/websiteDestinationKey";
import type { Story } from "../types";

type Option = {
  id: string;
  kind: Story["kind"];
  source: { url: string } | null;
  cta?: { url: string } | null;
};

/**
 * Match at most five requested slots to distinct pages. Prefer a free page;
 * move an earlier choice only if that lets another requested slot fit.
 * The returned references, URLs and proof are never rewritten.
 */
export function matchPlaybackSlots<T extends Option>(
  cards: T[],
  slots: Story["kind"][],
  limit: number,
  prior: T[] = [],
): T[] {
  const page = (card: T) => {
    const url = card.source?.url ?? card.cta?.url;
    return url ? (websiteDestinationKey(url) ?? url) : "story:" + card.id;
  };
  const used = new Set(prior.map(page));
  const ids = new Set(prior.map(card => card.id));
  const pool = cards.flatMap(card => {
    const url = page(card);
    if (used.has(url) || ids.has(card.id)) return [];
    ids.add(card.id);
    return [{ url, card }];
  });
  const options = slots.map(kind => pool.filter(row => row.card.kind === kind));
  const owners = new Map<string, number>();
  const selected = new Map<number, T>();
  function assign(i: number, visited: Set<string>): boolean {
    const take = ({ url, card }: { url: string; card: T }) => {
      owners.set(url, i);
      selected.set(i, card);
      return true;
    };
    const free = options[i].find(row => !owners.has(row.url));
    if (free) return take(free);
    for (const option of options[i]) {
      if (visited.has(option.url)) continue;
      visited.add(option.url);
      const current = owners.get(option.url);
      if (current !== undefined && assign(current, visited)) return take(option);
    }
    return false;
  }
  for (let i = 0; i < slots.length && selected.size < limit; i++) assign(i, new Set());
  return slots.flatMap((_, i) => selected.get(i) ?? []);
}
