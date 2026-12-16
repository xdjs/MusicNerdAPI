import { searchArtists } from "@/lib/artistSearch/searchArtists";
import type { ExternalSearchArtistResult, LocalSearchArtistResult } from "@/lib/artistSearch/types";
import { withArtistIds } from "@/lib/artistSearch/withArtistIds";
import { withProfileUrl } from "@/lib/artists/withProfileUrl";

type ListedArtist = (LocalSearchArtistResult & { url: string }) | ExternalSearchArtistResult;

/**
 * Artists matching a name, best first. Artists not yet in Music Nerd are
 * added so each has an id, unless read-only, when nothing is saved and they
 * come back with `id: null`. Music Nerd artists carry their profile url.
 *
 * @param name - The artist's name, or a Spotify/Deezer artist ID or URL.
 * @param readOnly - Save nothing.
 * @returns The listed artists.
 */
export async function listArtists(name: string, readOnly: boolean): Promise<ListedArtist[]> {
  const results = await searchArtists(name, []);
  const artists = readOnly ? results : await withArtistIds(results);
  return artists.map(artist => (artist.isExternalOnly ? artist : withProfileUrl(artist)));
}
