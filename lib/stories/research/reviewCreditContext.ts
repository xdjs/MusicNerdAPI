import { distinctPlaybackSources } from "./distinctPlaybackSources";
import type { CreditContext } from "./schemas";
import type { ResearchBrief, ResearchTarget } from "./types";

/** Look within the same authorized public originals for a different passage.
 * This is a private reading lead, never a speaker, identity or recording match.
 * Keep both links out of model input and of search strings. */
export function reviewCreditContext(
  target: ResearchTarget,
  credits: NonNullable<ResearchBrief["credits"]>,
  documents: unknown[],
): CreditContext[] {
  if (!target.recording) return [];
  const docs = distinctPlaybackSources(documents).filter(s =>
    target.artists.some(a => a.id === s.artistId && !a.recordingConflict),
  );
  const results: CreditContext[] = [];
  for (const c of credits) {
    const name = c.creditedAs.trim();
    if (
      name !== c.creditedAs ||
      name.length > 96 ||
      !/^[\p{L}0-9][\p{L}\p{N}\p{M} .’'&-]*$/u.test(name) ||
      name.replace(/[^\p{L}]/gu, "").length < 4
    )
      continue;
    const token = name.replaceAll(".", "\\.").split(/\s+/u).join("\\s+");
    const pattern = new RegExp("(?<![\\p{L}\\p{N}])" + token + "(?![\\p{L}\\p{N}])", "iu");
    for (const s of docs) {
      if (
        s.url === c.sourceUrl ||
        results.some(r => r.sourceUrl === s.url && r.creditedAs === name)
      )
        continue;
      const position = s.document.search(pattern);
      if (position < 0) continue;
      let start = Math.max(0, position - 340);
      if (/[\uDC00-\uDFFF]/.test(s.document.charAt(start))) start++;
      const passage = s.document.slice(start, start + 850).replace(/[\uD800-\uDBFF]$/u, "");
      results.push({
        artistId: s.artistId,
        sourceId: s.id,
        sourceKind: s.sourceKind,
        sourceRevision: s.revision,
        // A heading can identify a different video. Do not splice it into the citation.
        sourceHeading: s.sourceKind === "vault" ? (s.heading ?? null) : null,
        sourceUrl: s.url,
        attribution: s.attribution,
        creditUrl: c.sourceUrl,
        creditedAs: name,
        passage,
      });
      if (results.length >= 6) return results;
    }
  }
  return results;
}
