import { EXA_TEXT_CHARS } from "@/lib/exa/const";
import { MIN_EXCERPT_CHARS } from "@/lib/stories/generate/const";
import { checkStorySupport } from "@/lib/stories/generate/checkStorySupport";
import { isEvidenceUrl } from "@/lib/stories/generate/isEvidenceUrl";
import { readCitedPages } from "@/lib/stories/generate/readCitedPages";
import type { StoryCitation, StoryDraft } from "@/lib/stories/generate/types";

const normalize = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim();

/**
 * MNTV's verifyFactSources for stories: each story must be supported, in full, by its own cited
 * page, proven by a verbatim excerpt of at least 40 characters found in that page. Anything
 * else is dropped; no other page is substituted.
 *
 * @param drafts - Drafts that passed `acceptDraft`.
 * @param citations - The research's citations.
 * @returns The supported drafts, each with its read page.
 */
export async function verifyStoryDrafts(
  drafts: StoryDraft[],
  citations: StoryCitation[],
): Promise<{ draft: StoryDraft; page: StoryCitation }[]> {
  const cited = (d: StoryDraft) => citations.find(c => c.index === d.citIndex);
  const eligible = drafts.filter(d => isEvidenceUrl(cited(d)?.url ?? ""));
  const used = [...new Set(eligible.map(d => cited(d)!))];
  const pages = new Map((await readCitedPages(used)).map(p => [p.index, p]));
  const candidates = eligible.filter(d => pages.get(d.citIndex)?.text.trim());
  if (!candidates.length) return [];
  const checks = await checkStorySupport(
    candidates.map((d, index) => ({
      index,
      headline: d.headline,
      text: d.text,
      document: pages.get(d.citIndex)!.text.slice(0, EXA_TEXT_CHARS),
    })),
  );
  return candidates.flatMap((draft, index) => {
    const page = pages.get(draft.citIndex)!;
    const check = checks.find(c => c.index === index);
    const excerpt = normalize(check?.excerpt ?? "");
    const proven =
      check?.supported === true &&
      excerpt.length >= MIN_EXCERPT_CHARS &&
      normalize(page.text).includes(excerpt);
    return proven ? [{ draft, page }] : [];
  });
}
