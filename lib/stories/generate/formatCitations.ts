import { STORIES_PAGE_PROMPT_CHARS } from "@/lib/stories/generate/const";
import type { StoryCitation } from "@/lib/stories/generate/types";

/**
 * The citations as the writer reads them: `[CIT n] title — url`, then the page's text
 * when it was searched (the Lore's own sources are summarised by the Lore itself).
 *
 * @param citations - The numbered pages.
 * @returns One block per citation.
 */
export function formatCitations(citations: StoryCitation[]): string {
  return citations
    .map(c => {
      const head = `[CIT ${c.index}] ${c.title || c.url} — ${c.url}`;
      const text = c.text.slice(0, STORIES_PAGE_PROMPT_CHARS).trim();
      return text ? `${head}\n${text}` : head;
    })
    .join("\n\n");
}
