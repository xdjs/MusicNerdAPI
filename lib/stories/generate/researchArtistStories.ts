import { artistStoryHistory } from "./artistStoryHistory";
import { searchExa } from "@/lib/exa/searchExa";
import { artistInstagramSources } from "./artistInstagramSources";
import { artistPassages } from "./artistPassages";
import { artistStorySources } from "./artistStorySources";
import { publicStoryDocuments } from "./publicStoryDocuments";
import { selectArtistLeads } from "./selectArtistLeads";
import { STORIES_PER_KIND } from "./const";
import type { StoryResearch } from "./types";

/** Prefer approved sources, then one search for remaining coverage.
 * No profile summary or unrelated source can leak into a writer prompt. */
export async function researchArtistStories(
  artistId: string,
  artistName: string,
): Promise<StoryResearch> {
  const started = Date.now();
  const documents = await publicStoryDocuments(artistId, [
    ...(await artistStorySources(artistId)),
    ...(await artistInstagramSources(artistId)),
  ]);
  const history = await artistStoryHistory(artistId);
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
  const citations = await selectArtistLeads(
    artistName,
    passages,
    history.map(s => s.headline),
    // One 51s tick. Reuse spare search time for slow selection, leaving 21s for edits.
    Math.max(1000, Math.min(26000, 29000 - (Date.now() - started))),
  );
  return { artistName, lore: "", citations, passageCount: passages.length };
}
