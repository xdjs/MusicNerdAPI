import { EXA_EXCLUDED_DOMAINS, EXA_TEXT_CHARS } from "@/lib/exa/const";
import { exaRequest } from "@/lib/exa/exaRequest";
import type { ExaPage } from "@/lib/exa/types";

/**
 * An Exa search with page text, as MNTV runs it.
 *
 * @param query - The query.
 * @param numResults - How many pages to ask for.
 * @returns The pages found.
 */
export function searchExa(query: string, numResults: number): Promise<ExaPage[]> {
  return exaRequest("search", {
    query,
    type: "auto",
    numResults,
    livecrawl: "fallback",
    contents: { text: { maxCharacters: EXA_TEXT_CHARS } },
    excludeDomains: EXA_EXCLUDED_DOMAINS,
  });
}
