import { db } from "@/lib/db/db";
import { readLevelStories } from "./readLevelStories";
import { isGeneratingStories } from "./read/isGeneratingStories";
import { presentTitleStories } from "./read/presentTitleStories";
import type { ReadQuery } from "./read/schemas";
import type { StoriesView, StoryTarget } from "./types";

/** Existing public and MCP reads keep the full track → album → artist cascade by default. */
export async function readArtistStories(
  artistId: string,
  target: StoryTarget,
  query?: ReadQuery,
): Promise<StoriesView> {
  const generating = await isGeneratingStories(db, artistId);
  const levels = [target];
  if (!query?.fallback && target.track && target.album)
    levels.push({ track: null, album: target.album });
  if (query?.fallback !== "none" && (target.track || target.album))
    levels.push({ track: null, album: null });
  for (const level of levels) {
    const all = await readLevelStories(artistId, level);
    const substitute = level !== target && query?.fallback === "artist";
    const cards = all.filter(c =>
      substitute ? c.card.kind === "artist" : !query?.kinds || query.kinds.includes(c.card.kind),
    );
    if (!cards.length) continue;
    const stories = presentTitleStories(cards, query);
    return { generating, stories: substitute ? stories.slice(0, 1) : stories };
  }
  return { generating, stories: [] };
}
