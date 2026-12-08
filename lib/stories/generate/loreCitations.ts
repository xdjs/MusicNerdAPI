import { z } from "zod";
import { citableDocSourceSchema } from "@/lib/stories/generate/schemas";
import type { StoryCitation } from "@/lib/stories/generate/types";

/**
 * The Lore's sources that have a page, keeping the Lore's numbers so its [n] markers line up.
 * An interview answer has no page and can't be checked, so it can't be cited.
 *
 * @param sources - The Lore's `sources` column.
 * @returns The citable sources, text unread.
 */
export function loreCitations(sources: unknown): StoryCitation[] {
  const list = z.array(z.unknown()).safeParse(sources);
  if (!list.success) return [];
  return list.data.flatMap(raw => {
    const source = citableDocSourceSchema.safeParse(raw);
    if (!source.success) return [];
    const { id, label, url } = source.data;
    return [{ index: id, url, title: label, text: "", image: null }];
  });
}
