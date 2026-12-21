import { artistStoryHistory } from "./artistStoryHistory";
import { artistPassages } from "./artistPassages";
import { SONG_STORY_LIMIT } from "./const";
import { namesArtist } from "./namesArtist";
import { publicStoryDocuments } from "./publicStoryDocuments";
import { selectArtistLeads } from "./selectArtistLeads";
import type { StoryResearch } from "./types";
import { wikipediaSongPage } from "./wikipediaSongPage";
import { searchExa } from "@/lib/exa/searchExa";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * Research about one song, for the stories shown first while it plays (Pete, 2026-12-21).
 * Wikipedia's article on the song when there is one, then one search for pages that name
 * it. Only passages that name the song are kept, so nothing here is a general story about
 * the artist, and what is already told about the artist is not told again. The leads go
 * through the same writer, source check and editor as an artist's stories.
 *
 * @param artistId - The artist.
 * @param artistName - Their name.
 * @param target - The song, and its album when known.
 * @returns The selected passages; none when nothing names the song.
 */
export async function researchSongStories(
  artistId: string,
  artistName: string,
  target: StoryTarget & { track: string },
): Promise<StoryResearch> {
  const started = Date.now();
  const [article, pages] = await Promise.all([
    wikipediaSongPage(target.track, artistName),
    searchExa(
      `"${target.track}" "${artistName}" song recording producer story interview`,
      8,
      48000,
    ).catch(() => []),
  ]);
  const documents = await publicStoryDocuments(artistId, [
    ...article,
    ...pages.filter(page => !article.some(a => a.url === page.url)),
  ]);
  const history = await artistStoryHistory(artistId);
  const used = new Set(history.flatMap(s => (s.proof ? [s.proof] : [])));
  const passages = artistPassages(artistName, documents, undefined, used).filter(passage =>
    namesArtist(`${passage.title}\n${passage.text}`, target.track),
  );
  const budget = Math.max(1000, Math.min(20000, 29000 - (Date.now() - started)));
  const leads = await selectArtistLeads(
    artistName,
    passages,
    history.map(s => s.headline),
    budget,
  );
  return {
    artistName,
    lore: "",
    // A song's stories are about the song: a recommendation belongs to the artist's own run.
    citations: leads.filter(lead => lead.focus === "artist").slice(0, SONG_STORY_LIMIT),
    passageCount: passages.length,
    target,
  };
}
