import { fetchDeezerArtist } from "@/lib/musicPlatform/fetchDeezerArtist";
import { getSpotifyArtistImage } from "@/lib/musicPlatform/getSpotifyArtistImage";
import { getSpotifyHeaders } from "@/lib/spotify/getSpotifyHeaders";

/**
 * An artist's large photo from Spotify, else Deezer's 1000 px picture.
 *
 * @param spotifyId - Their Spotify id, or null.
 * @param deezerId - Their Deezer id, or null.
 * @returns The photo's URL, or null when neither platform has one.
 */
export async function findPlatformPortrait(
  spotifyId: string | null,
  deezerId: string | null,
): Promise<string | null> {
  if (spotifyId) {
    const headers = await getSpotifyHeaders().catch(() => null);
    const image = await getSpotifyArtistImage(spotifyId, headers).catch(() => null);
    if (image?.trim()) return image.trim();
  }
  if (!deezerId) return null;
  const artist = await fetchDeezerArtist(deezerId).catch(() => null);
  return artist?.picture_xl?.trim() || null;
}
