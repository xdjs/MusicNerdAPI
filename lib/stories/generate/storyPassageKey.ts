import type { PassageOrigin } from "./types";

/** Position in the exact document or physical PDF page, independent of URL aliases. */
export function storyPassageKey(origin: PassageOrigin) {
  return [origin.digest, origin.start, origin.end].join(":");
}
