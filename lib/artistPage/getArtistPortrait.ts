import { unstable_cache } from "next/cache";
import { findPlatformPortrait } from "@/lib/artistPage/findPlatformPortrait";
import { customImageUrl } from "@/lib/artists/customImageUrl";

const DAY_SECONDS = 86_400;

/** Throws when there is no photo, so a failed lookup is never cached. */
const cachedPlatformPortrait = unstable_cache(
  async (spotifyId: string | null, deezerId: string | null) => {
    const url = await findPlatformPortrait(spotifyId, deezerId);
    if (!url) throw new Error("No platform photo");
    return url;
  },
  ["artist-portrait"],
  { revalidate: DAY_SECONDS },
);

/**
 * The artist's large photo: their own upload, else their Spotify photo, else
 * their Deezer photo. Platform photos are cached for a day.
 *
 * @param artist - The artist's upload and platform ids.
 * @param artist.customImage - Their uploaded image.
 * @param artist.spotify - Their Spotify id.
 * @param artist.deezer - Their Deezer id.
 * @returns The photo's URL, or null. Never throws.
 */
export async function getArtistPortrait(artist: {
  customImage?: string | null;
  spotify?: string | null;
  deezer?: string | null;
}): Promise<string | null> {
  const uploaded = customImageUrl(artist.customImage);
  if (uploaded) return uploaded;
  const spotifyId = artist.spotify?.trim() || null;
  const deezerId = artist.deezer?.trim() || null;
  if (!spotifyId && !deezerId) return null;
  return cachedPlatformPortrait(spotifyId, deezerId).catch(() => null);
}
