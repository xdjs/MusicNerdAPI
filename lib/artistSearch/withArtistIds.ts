import { addExternalArtist } from "@/lib/artistSearch/addExternalArtist";
import type { LocalSearchArtistResult, SearchArtistResult } from "@/lib/artistSearch/types";

/**
 * Gives every search result a Music Nerd id: each artist not yet in Music
 * Nerd is added, and Music Nerd artists are kept as they are.
 *
 * @param results - Search results, in order.
 * @returns The same results, each with an id.
 */
export function withArtistIds(results: SearchArtistResult[]): Promise<LocalSearchArtistResult[]> {
  return Promise.all(
    results.map(result => (result.isExternalOnly ? addExternalArtist(result) : result)),
  );
}
