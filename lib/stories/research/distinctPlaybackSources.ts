import { isPlaybackSource } from "../playback/isPlaybackSource";
import { originalWithHeadingSchema } from "./schemas";
import type { OriginalWithHeading } from "./types";

/** Keep short sources for review, remove conflicted originals before either ranking pass. */
export function distinctPlaybackSources(items: unknown[]) {
  const distinct = new Map<string, OriginalWithHeading | null>();
  for (const value of items) {
    const parsed = originalWithHeadingSchema.safeParse(value);
    if (!parsed.success) continue;
    const s = parsed.data;
    if (!isPlaybackSource(s) || !s.document.trim()) continue;
    const key = s.sourceKind + ":" + s.id;
    const prior = distinct.get(key);
    if (prior === undefined) distinct.set(key, s);
    else if (
      prior &&
      (prior.revision !== s.revision ||
        prior.url !== s.url ||
        prior.artistId !== s.artistId ||
        prior.document !== s.document ||
        prior.attribution !== s.attribution ||
        prior.heading !== s.heading)
    )
      distinct.set(key, null);
  }
  return Array.from(distinct.values()).filter(s => s !== null);
}
