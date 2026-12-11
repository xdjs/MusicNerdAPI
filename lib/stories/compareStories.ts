/** Where each kind sits among stories added together, as Music Nerd TV orders a song's nuggets: artist, track or album, discovery; the support button last. */
const KIND_RANK: Record<string, number> = {
  artist: 0,
  album: 1,
  track: 1,
  discovery: 2,
  support: 3,
};

/**
 * Story order (Sweetman, 2026-12-10): one list, newest first by `created_at`; stories added by the
 * same generation share one `created_at` and go by kind (artist; album or track; discovery;
 * support). The order within a kind carries no meaning: each story is written to stand alone.
 *
 * @param a - One story's kind and creation time.
 * @param b - The other.
 * @returns A sort comparator result.
 */
export function compareStories(
  a: { kind: string; created_at: string | Date },
  b: { kind: string; created_at: string | Date },
): number {
  const newer = new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  return newer || (KIND_RANK[a.kind] ?? 4) - (KIND_RANK[b.kind] ?? 4);
}
