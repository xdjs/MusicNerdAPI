import { websiteDestinationKey } from "@/lib/sources/websiteDestinationKey";
import { compareStories } from "../compareStories";
import type { VerifiedEdition } from "../playback/types";
import type { Binding } from "./schemas";
import type { ReadCard } from "./types";

function assertion(url: string, body: string) {
  let page = websiteDestinationKey(url.split("#")[0]) ?? url;
  const separator = page.indexOf("?");
  if (separator >= 0)
    page =
      page.slice(0, separator + 1) +
      page
        .slice(separator + 1)
        .split("&")
        .sort()
        .join("&");
  return JSON.stringify([page, body.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase()]);
}

/** Suppress stale twins across IDs. A URL on its own never identifies a claim. */
export function mergeReadCards(
  saved: ReadCard[],
  editions: VerifiedEdition[],
  bindings: Binding[],
) {
  const owners = new Map<string, Set<string>>();
  const dates = new Map<string, string>();
  for (const { id, url, body, createdAt } of bindings) {
    const key = assertion(url, body);
    const ids = owners.get(key) ?? new Set<string>();
    owners.set(key, ids.add(id));
    const date = dates.get(id);
    if (!date || Date.parse(createdAt) > Date.parse(date)) dates.set(id, createdAt);
  }
  const eligible = new Set(editions.map(e => e.card.id));
  const facts = new Set(bindings.filter(b => b.origin === "fact").map(b => b.id));
  // When two current IDs carry the same assertion, prefer the reviewed fact.
  // Resolve ties by stable ID so changing format or query order never rotates copies.
  const ranked = [...editions].sort(
    (a, b) =>
      Number(facts.has(b.card.id)) - Number(facts.has(a.card.id)) ||
      a.card.id.localeCompare(b.card.id),
  );
  const claims = new Set<string>();
  const cards: ReadCard[] = [];
  for (const { card, recordingId, releaseId, format } of ranked) {
    const { id, kind, headline, text, source, imageUrl, cta } = card;
    const key = assertion(source.url, text);
    const others = owners.get(key);
    if (others && Array.from(others).some(owner => owner !== id && !eligible.has(owner))) continue;
    const claim = JSON.stringify([key, format, kind, recordingId, releaseId]);
    if (claims.has(claim)) continue;
    claims.add(claim);
    cards.push({
      recordingId,
      releaseId,
      format,
      createdAt: dates.get(id) ?? "1970-01-01",
      card: {
        id,
        kind,
        headline,
        text,
        imageUrl,
        cta,
        source: { url: source.url, title: source.title },
      },
    });
  }
  for (const item of saved) {
    const { id, source, text } = item.card;
    if (dates.has(id) || eligible.has(id) || (source && owners.has(assertion(source.url, text))))
      continue;
    cards.push(item);
  }
  const order = ({ card, createdAt }: ReadCard) => ({ kind: card.kind, created_at: createdAt });
  cards.sort((a, b) => compareStories(order(a), order(b)));
  const seen = new Set<string>();
  return cards.filter(({ card, format }) => {
    const key = format + ":" + card.id;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
