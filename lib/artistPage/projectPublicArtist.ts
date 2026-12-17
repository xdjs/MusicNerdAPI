import type { ArtistRow } from "@/lib/artists/types";

/**
 * The artist fields anyone may read. The saved bio stays out: only the About
 * that passed the public checks is passed in.
 *
 * @param artist - The artist row.
 * @param bio - The public About, or null.
 * @returns The public fields.
 */
export function projectPublicArtist(artist: ArtistRow, bio: string | null) {
  return {
    id: artist.id,
    name: artist.name,
    bio,
    spotify: artist.spotify,
    deezer: artist.deezer,
    customImage: artist.customImage,
    headerImagePosition: artist.headerImagePosition,
    linkOrder: artist.linkOrder,
    createdAt: artist.createdAt,
  };
}
