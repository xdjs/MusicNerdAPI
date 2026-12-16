import { EXA_EXCLUDED_DOMAINS, EXA_TEXT_CHARS } from "@/lib/exa/const";
import { getLoreVaultSources } from "@/lib/lore/getLoreVaultSources";
import type { StoryCitation } from "@/lib/stories/generate/types";

const unreadable = (url: string) => {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return EXA_EXCLUDED_DOMAINS.some(d => host === d || host.endsWith(`.${d}`));
  } catch {
    return true;
  }
};

/**
 * The Lore's citations with the text and image the vault already saved for them, so a story is
 * checked against the same evidence the Lore was written from. A source with no saved text that
 * Exa can't read either (a social post) is left out: the writer would cite it and the check
 * would always fail.
 *
 * @param artistId - The artist.
 * @param citations - The Lore's citations, text unread.
 * @returns The citations, filled where the vault has them.
 */
export async function fillFromVault(
  artistId: string,
  citations: StoryCitation[],
): Promise<StoryCitation[]> {
  if (!citations.length) return [];
  const saved = new Map((await getLoreVaultSources(artistId)).map(s => [s.url, s]));
  return citations.flatMap(c => {
    const source = saved.get(c.url);
    const text = source?.extractedText?.trim() ?? "";
    if (!text) return unreadable(c.url) ? [] : [c];
    const image = /^https?:\/\//.test(source?.ogImage ?? "")
      ? source!.ogImage!.replace(/^http:/, "https:")
      : null;
    return [
      { ...c, text: text.slice(0, EXA_TEXT_CHARS), image, title: c.title || source?.title || "" },
    ];
  });
}
