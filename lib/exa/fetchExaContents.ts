import { EXA_TEXT_CHARS } from "@/lib/exa/const";
import { exaRequest } from "@/lib/exa/exaRequest";
import type { ExaPage } from "@/lib/exa/types";

/**
 * The text of known pages, as MNTV's verifier fetches a cited page it has not read.
 *
 * @param urls - The pages.
 * @returns The pages Exa could read; an unreadable one is left out.
 */
export async function fetchExaContents(urls: string[]): Promise<ExaPage[]> {
  if (!urls.length) return [];
  return exaRequest("contents", {
    ids: urls,
    text: { maxCharacters: EXA_TEXT_CHARS },
    livecrawl: "fallback",
  });
}
