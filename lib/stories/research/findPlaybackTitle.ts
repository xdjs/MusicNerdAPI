import { inspectPlaybackTitle } from "./inspectPlaybackTitle";

/** A title hit is a lead only. An ambiguous version is never a match. */
export function findPlaybackTitle(text: string, title?: string, billed: string[] = []) {
  const hit = inspectPlaybackTitle(text, title, billed);
  return hit && !hit.issue ? hit.index : -1;
}
