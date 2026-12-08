import type { DocSource } from "@/lib/lore/types";
import type { StoryCitation } from "@/lib/stories/generate/types";

/**
 * The Lore's sources that have a page, keeping the Lore's numbers so its [n] markers line up.
 * An interview answer has no page and can't be checked, so it can't be cited.
 *
 * @param sources - The Lore's `sources` column.
 * @returns The citable sources, text unread.
 */
export function loreCitations(sources: unknown): StoryCitation[] {
  if (!Array.isArray(sources)) return [];
  return (sources as DocSource[]).flatMap(s =>
    typeof s?.id === "number" && typeof s.url === "string" && /^https?:\/\//.test(s.url)
      ? [{ index: s.id, url: s.url, title: s.label ?? "", text: "", image: null }]
      : [],
  );
}
