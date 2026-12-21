/**
 * A song's title as a listener would say it: no "(feat. X)", "- Single" or "[Remastered]",
 * and no difference of case, accents' form or punctuation. Two spellings of one song's title
 * are the same under it.
 *
 * @param title - The title as a service or a caller gives it.
 * @returns The comparable form; empty when nothing is left.
 */
export function songTitleSaid(title: string): string {
  return title
    .split(/\s+[([]|\s+-\s+/)[0]
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}
