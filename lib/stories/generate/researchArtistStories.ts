import { artistStoryHistory } from "./artistStoryHistory";
import { searchExa } from "@/lib/exa/searchExa";
import { artistInstagramSources } from "./artistInstagramSources";
import { artistPassages } from "./artistPassages";
import { artistStorySources } from "./artistStorySources";
import { publicStoryDocuments } from "./publicStoryDocuments";
import { selectArtistLeads } from "./selectArtistLeads";
import { songStoriesTold } from "./songStoriesTold";
import { STORIES_PER_KIND } from "./const";
import type { ArtistPassage, StoryResearch } from "./types";

/** Prefer approved sources, then one search for remaining coverage.
 * No profile summary or unrelated source can leak into a writer prompt.
 * `first` tells the first stories while the leads are chosen, for an artist with none. It gets
 * the passages and the selection's time, and returns the passages it saved, which are not
 * selected again. */
export async function researchArtistStories(
  artistId: string,
  artistName: string,
  first?: (passages: ArtistPassage[], timeoutMs: number, previous: string[]) => Promise<number[]>,
): Promise<StoryResearch> {
  const started = Date.now();
  const documents = await publicStoryDocuments(artistId, [
    ...(await artistStorySources(artistId)),
    ...(await artistInstagramSources(artistId)),
  ]);
  const history = await artistStoryHistory(artistId);
  // What the artist's songs and albums already tell is told: never again as an artist story.
  const previous = [...history, ...(await songStoriesTold(artistId))].map(s => s.headline);
  const used = new Set(history.flatMap(s => (s.proof ? [s.proof] : [])));
  const saved = new Set(documents.map(d => d.url));
  let passages = artistPassages(artistName, documents, undefined, used);
  // Captions never replace the search for articles.
  if (passages.filter(p => !p.origin.instagram).length < 2 * STORIES_PER_KIND) {
    const pages = await searchExa(
      `"${artistName}" musician interview profile recording stories collaborators`,
      10,
      48000,
    );
    const additional = await publicStoryDocuments(
      artistId,
      pages.filter(p => !saved.has(p.url)),
    );
    passages = artistPassages(artistName, [...documents, ...additional], undefined, used);
  }
  // One 51s tick. Reuse spare search time for slow selection, leaving 21s for edits.
  const budget = Math.max(1000, Math.min(26000, 29000 - (Date.now() - started)));
  const [citations, told] = await Promise.all([
    selectArtistLeads(artistName, passages, previous, budget),
    // A linked story is another artist's: this one still has none of their own.
    first && !history.some(s => !s.linked)
      ? first(passages, budget, previous).catch((): number[] => [])
      : ([] as number[]),
  ]);
  return {
    artistName,
    lore: "",
    citations: citations.filter(c => !told.includes(c.index)),
    passageCount: passages.length,
  };
}
