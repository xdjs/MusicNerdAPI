const SMALL = new Set(
  "the and for with from that this was were had has have his her their its into out not but then than just when after before about over off who whom what why how said says say told tell".split(
    " ",
  ),
);

/** A headline's telling words: lower case, no small words, and "liked" and "likes" as "like". */
function words(headline: string): Set<string> {
  const found = headline
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']s\b/g, "")
    .match(/[\p{L}\p{N}]+/gu);
  return new Set(
    (found ?? [])
      .filter(word => word.length > 2 && !SMALL.has(word))
      .map(word => (word.length > 4 ? word.replace(/(?:ing|ed|es|s)$/, "") : word)),
  );
}

/**
 * Whether two headlines tell the same event in other words: half or more of their telling
 * words are shared. The first stories are written side by side, before any editor reads
 * them, so two leads about one moment come out as two stories ("he didn't like cricket,
 * he loved it", twice), and a song's can repeat one the artist already has. Exact repeats
 * are caught by key elsewhere; this catches the paraphrase.
 *
 * @param a - One headline.
 * @param b - Another.
 * @returns True when they share at least half of their telling words.
 */
export function sameEvent(a: string, b: string): boolean {
  const left = words(a);
  const right = words(b);
  if (left.size < 3 || right.size < 3) return false;
  const shared = [...left].filter(word => right.has(word)).length;
  return shared / (left.size + right.size - shared) >= 0.5;
}
