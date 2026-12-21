import { researchArtistStories } from "./researchArtistStories";
import { researchSongStories } from "./researchSongStories";
import { searchExa } from "@/lib/exa/searchExa";
import type { ExaPage } from "@/lib/exa/types";
import { getArtistDoc } from "@/lib/lore/getArtistDoc";
import { STORIES_SEARCH_RESULTS } from "@/lib/stories/generate/const";
import { fillFromVault } from "@/lib/stories/generate/fillFromVault";
import { loreCitations } from "@/lib/stories/generate/loreCitations";
import { namesArtist } from "@/lib/stories/generate/namesArtist";
import type { ArtistPassage, StoryCitation, StoryResearch } from "@/lib/stories/generate/types";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Artist requests select individual passages. Releases use the artist's Lore plus MNTV's two
 * searches. The artist search runs only when there is no Lore. The discovery search asks for
 * real links (MNTV's asked for "similar sound", against its own no-similar-vibe rule). Stories
 * about a track or album add a search for it (MNTV's track search, without its long prompt).
 *
 * @param artistId - The artist.
 * @param artistName - Their name.
 * @param target - The track and album, if the stories are about one.
 * @param first - Tells an artist's first stories during the selection; see `researchArtistStories`.
 * @param song - Research the track as a song, through the artist pipeline (`researchSongStories`).
 * @returns The Lore, the numbered citations and the target.
 */
export async function gatherStoryResearch(
  artistId: string,
  artistName: string,
  target: StoryTarget = { track: null, album: null },
  first?: (passages: ArtistPassage[], timeoutMs: number, previous: string[]) => Promise<number[]>,
  song = false,
): Promise<StoryResearch> {
  if (!target.track && !target.album) return researchArtistStories(artistId, artistName, first);
  if (song && target.track)
    return researchSongStories(artistId, artistName, { ...target, track: target.track }, first);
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
  const release = target.track
    ? `"${target.track}" ${quoted} song`
    : target.album && `"${target.album}" ${quoted} album`;
  searches.push(searchExa(`${release} recording producer story interview`, STORIES_SEARCH_RESULTS));
  const pages = (await Promise.all(searches)).flat();
  const cited = addPages(citations, pages, artistName);
  return { artistName, lore, citations: cited, target };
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
