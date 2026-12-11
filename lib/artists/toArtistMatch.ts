import type { LocalSearchArtistResult } from "@/lib/artistSearch/types";
import { MUSICNERD_WEB_URL } from "@/lib/const";

/** The artist `GET /api/artists` returns. */
export type ArtistMatch = {
  id: string;
  name: string | null;
  spotify: string | null;
  deezer: string | null;
  imageUrl: string | null;
  url: string;
};

/**
 * The public shape of one looked-up artist, with its musicnerd.net profile.
 *
 * @param artist - The Music Nerd artist from search.
 * @returns Its id, name, platform ids, image and profile url.
 */
export function toArtistMatch(artist: LocalSearchArtistResult): ArtistMatch {
  const { id, name, spotify, deezer, imageUrl } = artist;
  return { id, name, spotify, deezer, imageUrl, url: `${MUSICNERD_WEB_URL}/artist/${id}` };
}
