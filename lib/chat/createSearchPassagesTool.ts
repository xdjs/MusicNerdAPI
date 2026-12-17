import type { articleResults } from "@/lib/articleArchive/articleResults";
import { tool } from "ai";
import { z } from "zod";
import type { ChatDocumentRef, ChatDocuments } from "@/lib/chat/createChatDocuments";
import { mergeSearchHits } from "@/lib/chat/mergeSearchHits";
import { trimToPassage } from "@/lib/chat/trimToPassage";
import { countDocumentUnits } from "@/lib/units/countDocumentUnits";
import { readUnits } from "@/lib/units/readUnits";
import { searchUnits } from "@/lib/units/searchUnits";
import { SHORT_DOCUMENT_CHARS, SHORT_DOCUMENT_UNITS, type UnitHit } from "@/lib/units/types";

/** Searches one answer may run; the fifth is refused. */
const MAX_SEARCHES = 4;

/** The most hits the secondary search may add on the first call of an answer. */
const EXTRA_HITS = 6;

/** The first search can combine the visitor's wording and the model query.
 * Keep the primary ranking intact. Combining scores can push out a unique hit.
 * Read one whole short document when its pages and token budget permit it.
 * Archived articles share this budget and citation registry, never automatic expansion.
 */
export function createSearchPassagesTool(
  artistId: string,
  documents: ChatDocuments,
  opts: {
    names: string[];
    question?: string;
    followUp?: boolean;
    signal?: AbortSignal;
    archived?: typeof articleResults;
    search?: typeof searchUnits;
    count?: typeof countDocumentUnits;
    read?: typeof readUnits;
    budget: { remainingTokens: number };
  },
) {
  const search = opts.search ?? searchUnits;
  const count = opts.count ?? countDocumentUnits;
  const read = opts.read ?? readUnits;
  let searches = 0;
  const question = opts.question?.trim() ?? "";
  return tool({
    description:
      "Search the artist's saved documents (vault files, their own posts, confirmed research) for passages that answer the question. Always search first. Each result is a whole unit (a page or section; a very long page is cut to its best-matching part) of document n at a locator such as `p.3`; cite it as [n, locator]. Each document lists how many of its units were shown (`shown`) out of its total (`units`). When a short document has several hits, the whole document is included and `expanded` names it. `weak: true` is only an early sign that nothing matched well; decide from the passages whether they answer.",
    inputSchema: z.object({ query: z.string().min(1).max(300) }),
    execute: async ({ query }) => {
      // Counted before the await, so parallel calls in one step cannot slip past the cap.
      const first = searches === 0;
      if (++searches > MAX_SEARCHES)
        return { error: "Search limit reached for this answer", results: [], documents: [] };
      const searchOne = (text: string) =>
        search(artistId, text, { names: opts.names, signal: opts.signal });
      let hits: UnitHit[];
      let weak: boolean;
      if (first && question !== "" && question.toLowerCase() !== query.trim().toLowerCase()) {
        const [asked, queried] = await Promise.all([searchOne(question), searchOne(query)]);
        const [primary, secondary] = opts.followUp ? [queried, asked] : [asked, queried];
        hits = mergeSearchHits(primary.hits, secondary.hits, EXTRA_HITS);
        weak = primary.weak && secondary.weak;
      } else {
        ({ hits, weak } = await searchOne(query));
      }
      const terms =
        first && question
          ? (opts.followUp ? [query, question] : [question, query]).join(" ")
          : query;
      const archive = await opts.archived?.(artistId, terms, documents, opts.budget, opts.names);
      // One article can also have a legacy partial vault or evidence copy.
      // Do not stream its body under a second document number.
      const articleUrls = new Set(
        documents
          .all()
          .flatMap(({ ref }) => (ref.sourceKind === "article" && ref.url ? [ref.url] : [])),
      );
      type UnitRef = ChatDocumentRef & { sourceKind: UnitHit["sourceKind"] };
      const registered = new Map<number, UnitRef>();
      const shown = new Map<number, number>();
      const results: { n: number; locator: string; title: string; passage: string }[] = [];
      // The results whose unit was cut to a window.
      const windowed = new Set<(typeof results)[number]>();
      let truncated = false;
      for (const hit of hits) {
        if (hit.url && articleUrls.has(hit.url)) continue;
        const passage = trimToPassage(hit.text, query);
        const tokens = Math.ceil(passage.length / 4);
        if (tokens > opts.budget.remainingTokens) {
          truncated = true;
          break;
        }
        opts.budget.remainingTokens -= tokens;
        const ref: ChatDocumentRef = {
          sourceKind: hit.sourceKind,
          sourceId: hit.sourceId,
          revision: hit.sourceRevision,
          title: hit.title ?? "Untitled",
          url: hit.url,
        };
        const n = documents.register(ref);
        if (!registered.has(n))
          registered.set(n, { ...(documents.get(n) ?? ref), sourceKind: hit.sourceKind });
        shown.set(n, (shown.get(n) ?? 0) + 1);
        const result = { n, locator: hit.locator, title: ref.title, passage };
        results.push(result);
        if (passage.length < hit.text.length) windowed.add(result);
      }
      const listed = [...registered];
      const totals = listed.length
        ? await count(
            artistId,
            listed.map(([, ref]) => ({ sourceKind: ref.sourceKind, sourceId: ref.sourceId })),
          )
        : new Map<string, number>();
      const unitsOf = (n: number, ref: ChatDocumentRef) =>
        totals.get(`${ref.sourceKind}:${ref.sourceId}`) ?? shown.get(n)!;
      // Listed in order of each document's first hit, so the first that qualifies ranks highest.
      const short = listed.find(([n, ref]) => {
        const units = unitsOf(n, ref);
        return shown.get(n)! >= 2 && shown.get(n)! < units && units <= SHORT_DOCUMENT_UNITS;
      });
      let expanded: number | null = null;
      if (short) {
        const [n, ref] = short;
        const whole = await read(
          artistId,
          { sourceKind: ref.sourceKind, sourceId: ref.sourceId },
          [],
        );
        // A document that changed or went private since it was numbered is not expanded.
        if (whole && whole.revision === ref.revision) {
          const full = new Map(whole.units.map(unit => [unit.locator, unit.text]));
          const mine = results.filter(r => r.n === n);
          const seen = new Set(mine.map(r => r.locator));
          const rest = whole.units.filter(unit => !seen.has(unit.locator));
          // A ranked hit shown windowed is replaced by its whole unit, and that text is counted too.
          const widened = mine.filter(r => windowed.has(r) && full.has(r.locator));
          const extraChars = widened.reduce(
            (sum, r) => sum + full.get(r.locator)!.length - r.passage.length,
            0,
          );
          const extraTokens = widened.reduce(
            (sum, r) =>
              sum + Math.ceil(full.get(r.locator)!.length / 4) - Math.ceil(r.passage.length / 4),
            0,
          );
          const chars = rest.reduce((sum, unit) => sum + unit.text.length, 0) + extraChars;
          const tokens =
            rest.reduce((sum, unit) => sum + Math.ceil(unit.text.length / 4), 0) + extraTokens;
          if (chars <= SHORT_DOCUMENT_CHARS && tokens <= opts.budget.remainingTokens) {
            opts.budget.remainingTokens -= tokens;
            for (const r of widened) r.passage = full.get(r.locator)!;
            for (const unit of rest)
              results.push({ n, locator: unit.locator, title: ref.title, passage: unit.text });
            totals.set(`${ref.sourceKind}:${ref.sourceId}`, whole.units.length);
            shown.set(n, whole.units.length);
            expanded = n;
          }
        }
      }
      return {
        results,
        ...(archive?.articles.length ? { articles: archive.articles } : {}),
        weak: weak && !archive?.articles.length,
        truncated,
        expanded,
        documents: [
          ...listed.map(([n, ref]) => ({
            n,
            sourceKind: ref.sourceKind,
            sourceId: ref.sourceId,
            revision: ref.revision,
            title: ref.title,
            url: ref.url,
            // A document that left the index since the search still had the units just shown.
            units: unitsOf(n, ref),
            shown: shown.get(n)!,
          })),
          ...(archive?.documents ?? []),
        ],
      };
    },
  });
}
