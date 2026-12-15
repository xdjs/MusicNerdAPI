import type { Story, StoryLevel } from "./types";

type Entry = { level: StoryLevel; story: Story };

/** The generation target can include general context. Only a matching subject and kind earn
 * a track or album slot. Keep discovery labeled and available even on an otherwise empty read.
 */
export function groupStoriesByScope(entries: Entry[]): Record<StoryLevel, Story[]> {
  const groups: Record<StoryLevel, Story[]> = { track: [], album: [], artist: [] };
  const ids = new Set<string>();
  const passages = new Set<string>();
  const order = ["track", "album", "artist", "discovery"] as const;
  for (const kind of order) {
    for (const { level, story } of entries) {
      if (story.kind !== kind) continue;
      if ((kind === "track" || kind === "album") && kind !== level) continue;
      const body = story.text.normalize("NFKC").trim().replace(/\s+/gu, " ").toLowerCase();
      if (!body || ids.has(story.id) || passages.has(body)) continue;
      ids.add(story.id);
      passages.add(body);
      groups[kind === "discovery" ? "artist" : kind].push(story);
    }
  }
  return groups;
}
