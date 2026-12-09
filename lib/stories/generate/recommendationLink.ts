import { MUSICNERD_WEB_URL } from "@/lib/const";
import type { NamedArtist } from "@/lib/stories/generate/findArtistByName";

/**
 * Where a discovery story's Play button goes: the recommended artist's Music Nerd page when we
 * have them, else a Spotify search for the name (MNTV falls back to a name search too).
 *
 * @param name - The recommended artist, as the story names them.
 * @param found - That artist in our database, from `findArtistByName`, or null.
 * @returns The button's URL.
 */
export function recommendationLink(name: string, found: NamedArtist | null): string {
  return found
    ? `${MUSICNERD_WEB_URL}/artist/${found.id}`
    : `https://open.spotify.com/search/${encodeURIComponent(name)}`;
}
