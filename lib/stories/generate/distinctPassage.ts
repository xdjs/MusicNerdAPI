import type { StoryCitation } from "./types";

/** One interview or PDF may document several moments. A second copy of a
 * passage or a heavily overlapping window is still the same evidence. */
export function distinctPassage(page: StoryCitation, used: StoryCitation[]) {
  return used.every(other => {
    const a = page.origin,
      b = other.origin;
    if (!a || !b) return page.url !== other.url;
    if (a.digest !== b.digest && (page.url !== other.url || a.locator !== b.locator)) return true;
    const overlap = Math.min(a.end, b.end) - Math.max(a.start, b.start);
    return overlap * 2 < Math.min(a.end - a.start, b.end - b.start);
  });
}
