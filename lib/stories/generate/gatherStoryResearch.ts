import { searchExa } from "@/lib/exa/searchExa";
import type { ExaPage } from "@/lib/exa/types";
import { getArtistDoc } from "@/lib/lore/getArtistDoc";
import { STORIES_SEARCH_RESULTS } from "@/lib/stories/generate/const";
import { fillFromVault } from "@/lib/stories/generate/fillFromVault";
import { loreCitations } from "@/lib/stories/generate/loreCitations";
import { namesArtist } from "@/lib/stories/generate/namesArtist";
import type { StoryCitation, StoryResearch } from "@/lib/stories/generate/types";

/**
 * What the writer works from: the artist's Lore (the onboarding research), plus MNTV's two
 * searches. The artist search runs only when there is no Lore. The discovery search asks for
 * real links (MNTV's asked for "similar sound", against its own no-similar-vibe rule).
 *
 * @param artistId - The artist.
 * @param artistName - Their name.
 * @returns The Lore and the numbered citations.
 */
export async function gatherStoryResearch(
  artistId: string,
  artistName: string,
): Promise<StoryResearch> {
  const doc = await getArtistDoc(artistId);
  const lore = doc?.content ?? "";
  const citations = lore.trim() ? await fillFromVault(artistId, loreCitations(doc?.sources)) : [];
  const quoted = `"${artistName}"`;
  const searches = [
    lore.trim()
      ? Promise.resolve([])
      : searchExa(
          `${quoted} music interview OR profile OR feature OR review`,
          STORIES_SEARCH_RESULTS,
        ),
    searchExa(`${quoted} collaborators producer label scene influenced by`, STORIES_SEARCH_RESULTS),
  ];
  const pages = (await Promise.all(searches)).flat();
  return { artistName, lore, citations: addPages(citations, pages, artistName) };
}

function addPages(citations: StoryCitation[], pages: ExaPage[], artistName: string) {
  const seen = new Set(citations.map(c => c.url));
  let next = citations.reduce((max, c) => Math.max(max, c.index), 0) + 1;
  const added = pages.flatMap(page => {
    if (seen.has(page.url) || !namesArtist(`${page.title}\n${page.text}`, artistName)) return [];
    seen.add(page.url);
    return [{ index: next++, ...page }];
  });
  return [...citations, ...added];
}
