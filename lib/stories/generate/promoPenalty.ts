const SALES =
  /\b(?:out now|link in (?:my |the )?bio|pre-?save|pre-?order|tickets?|on sale|tour dates?|stream(?:ing)? now|available now|merch|giveaway|use code|swipe up|rsvp|sold out)\b/gi;

/** Ranking points a caption loses for sales copy: two for each different phrase, six at most.
 * An announcement then ranks below a story, and a story beside a plug below a clean one. */
export function promoPenalty(text: string) {
  const phrases = new Set(text.match(SALES)?.map(p => p.toLowerCase().replace(/\s+/g, " ")));
  return Math.min(phrases.size, 3) * 2;
}
