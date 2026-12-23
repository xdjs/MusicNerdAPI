import { checkArtistBatches } from "./checkArtistBatches";
import { EXA_TEXT_CHARS } from "@/lib/exa/const";
import { MIN_EXCERPT_CHARS } from "@/lib/stories/generate/const";
import { checkStorySupport } from "@/lib/stories/generate/checkStorySupport";
import { instagramContext } from "@/lib/stories/generate/instagramContext";
import { isEvidenceUrl } from "@/lib/stories/generate/isEvidenceUrl";
import { readCitedPages } from "@/lib/stories/generate/readCitedPages";
import { recheckCaptionsAlone } from "@/lib/stories/generate/recheckCaptionsAlone";
import type {
  RejectStory,
  RejectionReason,
  StoryCitation,
  StoryDraft,
} from "@/lib/stories/generate/types";

// An Instagram link is evidence only as the artist's own saved caption, which carries its origin.
const instagram = (url: string) => /(^|\.)instagram\.com$/i.test(new URL(url).hostname);
const normalize = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim();

/**
 * MNTV's verifyFactSources for stories: each story must be supported, in full, by its own cited
 * page, proven by a verbatim excerpt of at least 40 characters found in that page. Anything
 * else is dropped; no other page is substituted.
 *
 * @param drafts - Drafts that passed `acceptDraft`.
 * @param citations - The research's citations.
 * @param reject - Records why a draft did not pass the existing evidence check.
 * @param song - The requested recording. Only track drafts need to prove that connection.
 * @returns The supported drafts, each with its read page.
 */
export async function verifyStoryDrafts(
  drafts: StoryDraft[],
  citations: StoryCitation[],
  reject?: RejectStory,
  song?: { artist: string; title: string },
): Promise<{ draft: StoryDraft; page: StoryCitation }[]> {
  const cited = (d: StoryDraft) => citations.find(c => c.index === d.citIndex);
  const eligible = drafts.filter(d => {
    const page = cited(d);
    if (page && isEvidenceUrl(page.url) && (!instagram(page.url) || page.origin?.instagram))
      return true;
    reject?.(d, page ? "ineligible_source" : "missing_citation");
    return false;
  });
  const used = [...new Set(eligible.map(d => cited(d)!))];
  const pages = new Map((await readCitedPages(used)).map(p => [p.index, p]));
  const candidates = eligible.filter(d => {
    if (pages.get(d.citIndex)?.text.trim()) return true;
    reject?.(d, "unreadable_source");
    return false;
  });
  if (!candidates.length) return [];
  const inputs = candidates.map((d, index) => ({
    index,
    ...(song && d.kind === "track" ? { song } : {}),
    headline: d.headline,
    text: d.text,
    document: pages.get(d.citIndex)!.text.slice(0, EXA_TEXT_CHARS),
    sourceNote: instagramContext(pages.get(d.citIndex)!),
  }));
  const checks = candidates.every(d => !!pages.get(d.citIndex)?.origin)
    ? await recheckCaptionsAlone(inputs, await checkArtistBatches(inputs))
    : await checkStorySupport(inputs, false);
  return candidates.flatMap((draft, index) => {
    const page = pages.get(draft.citIndex)!;
    const check = checks.find(c => c.index === index);
    const excerpt = normalize(check?.excerpt ?? "");
    let reason: RejectionReason | undefined;
    if (!check) reason = "missing_check";
    else if (check.supported !== true) reason = "unsupported";
    // A good quote about another song is conclusive, even for an artist's own caption.
    else if (inputs[index].song && (!("aboutSong" in check) || check.aboutSong !== true)) {
      reject?.(draft, "unsupported", { field: "both", category: "identity" });
      return [];
    } else if (!excerpt) reason = "missing_excerpt";
    else if (excerpt.length < MIN_EXCERPT_CHARS) reason = "short_excerpt";
    else if (!normalize(page.text).includes(excerpt)) reason = "non_verbatim_excerpt";
    if (!reason) return [{ draft, page }];
    if (reason === "unsupported" && check?.issue) reject?.(draft, reason, check.issue);
    else reject?.(draft, reason);
    return [];
  });
}
