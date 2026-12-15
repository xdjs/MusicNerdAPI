import type { Story, StoryLevel } from "../types";
import type { ReadCard } from "./types";
import type { ReadQuery } from "./schemas";

/** Classify by evidence, not the generation target. A single interview can support several facts. */
export function groupStoriesByScope(
  entries: ReadCard[],
  query: Pick<ReadQuery, "seen" | "limit" | "format" | "requireImage"> & {
    kinds?: readonly Story["kind"][];
  },
) {
  const groups: Record<StoryLevel, Story[]> = { track: [], album: [], artist: [] };
  const ids = new Set(query.seen);
  const bodies = new Set<string>();
  const key = (story: Story) =>
    story.text.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
  for (const { card } of entries) if (ids.has(card.id)) bodies.add(key(card));
  for (const kind of ["track", "album", "artist", "discovery"] as const) {
    if (query.kinds && !query.kinds.includes(kind)) continue;
    const list = groups[kind === "discovery" ? "artist" : kind];
    for (const entry of entries) {
      const { card, format, recordingId, releaseId, level } = entry;
      if (card.kind !== kind || format !== query.format || (query.requireImage && !card.imageUrl))
        continue;
      if (kind === "track" && !recordingId && level !== "track") continue;
      if (kind === "album" && !releaseId && level !== "album") continue;
      const body = key(card);
      if (!body || ids.has(card.id) || bodies.has(body)) continue;
      ids.add(card.id);
      bodies.add(body);
      if (!query.limit || list.length < query.limit) list.push(card);
    }
  }
  return groups;
}
