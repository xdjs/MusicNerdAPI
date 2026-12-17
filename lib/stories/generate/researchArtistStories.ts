import { searchExa } from "@/lib/exa/searchExa";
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
  const documents = await publicStoryDocuments(artistId, await artistStorySources(artistId));
  const saved = new Set(documents.map(d => d.url));
  let passages = artistPassages(artistName, documents);
  if (new Set(passages.map(p => p.url)).size < 2 * STORIES_PER_KIND) {
    const pages = await searchExa(
      `"${artistName}" musician interview profile recording stories collaborators`,
      10,
      48000,
    );
    const additional = await publicStoryDocuments(
      artistId,
      pages.filter(p => !saved.has(p.url)),
    );
    passages = artistPassages(artistName, [...documents, ...additional]);
  }
  const citations = await selectArtistLeads(artistName, passages);
  return { artistName, lore: "", citations, passageCount: passages.length };
}
