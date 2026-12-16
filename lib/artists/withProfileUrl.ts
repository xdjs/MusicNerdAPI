import type { LocalSearchArtistResult } from "@/lib/artistSearch/types";
import { MUSICNERD_WEB_URL } from "@/lib/const";

/**
 * A search result with its musicnerd.net profile url.
 *
 * @param artist - A Music Nerd artist from search.
 * @returns The same artist plus `url`.
 */
export function withProfileUrl(
  artist: LocalSearchArtistResult,
): LocalSearchArtistResult & { url: string } {
  return { ...artist, url: `${MUSICNERD_WEB_URL}/artist/${artist.id}` };
}
