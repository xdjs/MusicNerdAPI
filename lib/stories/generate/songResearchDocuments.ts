import { artistInstagramSources } from "./artistInstagramSources";
import { artistStorySources } from "./artistStorySources";
import { ownSiteUrl } from "./ownSiteUrl";
import { publicStoryDocuments } from "./publicStoryDocuments";
import type { ArtistDocument } from "./types";
import { wikipediaSongPage } from "./wikipediaSongPage";
import { searchExa } from "@/lib/exa/searchExa";

/**
 * Everything a song's research reads: Wikipedia's article on the song when there is one, one
 * search for pages that name it, and the artist's own saved sources and post captions, less
 * what the feed's public-source rules refuse.
 *
 * @param artistId - The artist.
 * @param artistName - Their name.
 * @param track - The song's title.
 * @returns The readable documents; it throws when neither the article nor the search could be read.
 */
export async function songResearchDocuments(
  artistId: string,
  artistName: string,
  track: string,
): Promise<ArtistDocument[]> {
  // One source failing leaves the other. With neither readable the job fails and is tried
  // again: an outage must never be saved as "nothing is written about this song".
  const [wiki, search] = await Promise.allSettled([
    wikipediaSongPage(track, artistName),
    searchExa(`"${track}" "${artistName}" song recording producer story interview`, 8, 48000),
  ]);
  if (wiki.status === "rejected") console.warn("[songResearchDocuments] Wikipedia:", wiki.reason);
  const article = wiki.status === "fulfilled" ? wiki.value : [];
  if (search.status === "rejected" && !article.length) throw search.reason;
  // Music Nerd's own pages repeat what the artist posted: never a source for a story.
  const pages = (search.status === "fulfilled" ? search.value : []).filter(
    page => !ownSiteUrl(page.url),
  );
  // What the artist has said themselves comes along: their saved sources and the captions
  // of their own posts. For most songs nothing else is written.
  const own = [
    ...(await artistStorySources(artistId)),
    ...(await artistInstagramSources(artistId)),
  ];
  const found = [...article, ...pages.filter(page => !article.some(a => a.url === page.url))];
  return publicStoryDocuments(artistId, [
    ...found,
    ...own.filter(source => !found.some(page => page.url === source.url)),
  ]);
}
