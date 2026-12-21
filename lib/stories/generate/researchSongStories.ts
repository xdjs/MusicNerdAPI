import { artistStoryHistory } from "./artistStoryHistory";
import { artistInstagramSources } from "./artistInstagramSources";
import { artistPassages } from "./artistPassages";
import { artistStorySources } from "./artistStorySources";
import { SONG_STORY_LIMIT } from "./const";
import { namesArtist } from "./namesArtist";
import { ownSiteUrl } from "./ownSiteUrl";
import { publicStoryDocuments } from "./publicStoryDocuments";
import { selectArtistLeads } from "./selectArtistLeads";
import type { ArtistPassage, StoryResearch } from "./types";
import { wikipediaSongPage } from "./wikipediaSongPage";
import { searchExa } from "@/lib/exa/searchExa";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Research about one song, for the stories shown first while it plays (Pete, 2026-12-21).
 * Wikipedia's article on the song when there is one, one search for pages that name it,
 * and the artist's own saved sources and post captions (Pete, 2026-12-21). Only passages that name the song are kept, so nothing here is a general story about
 * the artist, and what is already told about the artist is not told again. The leads go
 * through the same writer, source check and editor as an artist's stories.
 *
 * @param artistId - The artist.
 * @param artistName - Their name.
 * @param target - The song, and its album when known.
 * @param first - Tells the first stories during the selection; it returns the passages it saved.
 * @returns The selected passages; none when nothing names the song.
 */
export async function researchSongStories(
  artistId: string,
  artistName: string,
  target: StoryTarget & { track: string },
  first?: (passages: ArtistPassage[], timeoutMs: number, previous: string[]) => Promise<number[]>,
): Promise<StoryResearch> {
  const started = Date.now();
  // One source failing leaves the other. With neither readable the job fails and is tried
  // again: an outage must never be saved as "nothing is written about this song".
  const [wiki, search] = await Promise.allSettled([
    wikipediaSongPage(target.track, artistName),
    searchExa(
      `"${target.track}" "${artistName}" song recording producer story interview`,
      8,
      48000,
    ),
  ]);
  if (wiki.status === "rejected") console.warn("[researchSongStories] Wikipedia:", wiki.reason);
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
  const documents = await publicStoryDocuments(artistId, [
    ...found,
    ...own.filter(source => !found.some(page => page.url === source.url)),
  ]);
  const history = await artistStoryHistory(artistId);
  const used = new Set(history.flatMap(s => (s.proof ? [s.proof] : [])));
  // Only passages that name the song, chosen before the passage budget is spent.
  const passages = artistPassages(artistName, documents, undefined, used, (title, text) =>
    namesArtist(`${title}\n${text}`, target.track),
  );
  const budget = Math.max(1000, Math.min(20000, 29000 - (Date.now() - started)));
  const previous = history.map(s => s.headline);
  // The first song stories are told and saved while the leads are chosen, as an artist's are.
  const [leads, told] = await Promise.all([
    selectArtistLeads(artistName, passages, previous, budget, target.track),
    first ? first(passages, budget, previous).catch((): number[] => []) : ([] as number[]),
  ]);
  return {
    artistName,
    lore: "",
    // A song's stories are about the song: a recommendation belongs to the artist's own run.
    citations: leads
      .filter(lead => lead.focus === "artist" && !told.includes(lead.index))
      .slice(0, Math.max(0, SONG_STORY_LIMIT - told.length)),
    passageCount: passages.length,
    target,
  };
}
