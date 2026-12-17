import type { ArtistLink } from "@/lib/artists/types";

/**
 * One platform link as the public page shows it, without the urlmap's
 * matching and formatting columns.
 *
 * @param link - The link, as `getArtistLinks` builds it.
 * @returns The public fields.
 */
export function projectPublicLink(link: ArtistLink) {
  return {
    siteName: link.siteName,
    artistUrl: link.artistUrl,
    cardPlatformName: link.cardPlatformName,
    siteImage: link.siteImage,
    isMonetized: link.isMonetized,
    platformTypeList: link.platformTypeList,
  };
}
