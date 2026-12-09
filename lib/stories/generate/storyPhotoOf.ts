import { customImageUrl } from "@/lib/artists/customImageUrl";
import { getSpotifyArtistImage } from "@/lib/musicPlatform/getSpotifyArtistImage";
import { copyStoryImage } from "@/lib/stories/generate/copyStoryImage";

/** The two places an artist's photo can come from. */
type PhotoSource = { customImage: string | null; spotify: string | null };

/**
 * An artist's own photo, copied to our storage for a story: their uploaded image, else their
 * Spotify image (Spotify's public oEmbed, no token), the same photo their profile header shows.
 *
 * @param artist - Its photo sources.
 * @param storyArtistId - The artist whose story set the copy is filed under.
 * @returns Our public URL for the copy, or null when the artist has no usable photo.
 */
export async function storyPhotoOf(
  artist: PhotoSource,
  storyArtistId: string,
): Promise<string | null> {
  const own = customImageUrl(artist.customImage);
  const copied = own ? await copyStoryImage(own, storyArtistId) : null;
  if (copied) return copied;
  const spotify = artist.spotify ? await getSpotifyArtistImage(artist.spotify, null) : null;
  return spotify ? copyStoryImage(spotify, storyArtistId) : null;
}
