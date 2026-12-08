import { fetchExaContents } from "@/lib/exa/fetchExaContents";
import type { StoryCitation } from "@/lib/stories/generate/types";

/**
 * The cited pages with their text: a searched page already has it; a Lore source is read
 * through Exa, as MNTV's verifier reads a page it hasn't seen. An unreadable page stays empty.
 *
 * @param citations - The pages the drafts cite.
 * @returns The same pages, text (and the page's image) filled where Exa could read them.
 */
export async function readCitedPages(citations: StoryCitation[]): Promise<StoryCitation[]> {
  const unread = citations.filter(c => !c.text.trim()).map(c => c.url);
  const read = new Map((await fetchExaContents([...new Set(unread)])).map(p => [p.url, p]));
  return citations.map(c => {
    const page = read.get(c.url);
    return page ? { ...c, text: page.text, image: page.image, title: c.title || page.title } : c;
  });
}
