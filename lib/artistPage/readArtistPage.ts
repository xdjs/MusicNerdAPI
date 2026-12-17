import { getArtistPortrait } from "@/lib/artistPage/getArtistPortrait";
import { getPublicSourceIds } from "@/lib/artistPage/getPublicSourceIds";
import { projectPublicArtist } from "@/lib/artistPage/projectPublicArtist";
import { projectPublicLink } from "@/lib/artistPage/projectPublicLink";
import { projectPublicSources } from "@/lib/artistPage/projectPublicSources";
import { getArtistLinks } from "@/lib/artists/getArtistLinks";
import type { ArtistRow } from "@/lib/artists/types";
import { findActiveClaim } from "@/lib/artistViewer/findActiveClaim";
import { getPublicArtistAbout } from "@/lib/bio/getPublicArtistAbout";
import { getPublicSavedBio } from "@/lib/bio/getPublicSavedBio";
import { publicLinkRevision } from "@/lib/directoryDiscovery/publicLinkRevision";
import { getHiddenLinkSourceIds } from "@/lib/links/getHiddenLinkSourceIds";
import { getConflictingMusicSourceIds } from "@/lib/musicLinks/getConflictingMusicSourceIds";
import { getVaultSourcesByStatus } from "@/lib/vault/getVaultSourcesByStatus";

/**
 * What an artist's public page shows: the artist, claim status, About, photo,
 * links and public sources.
 *
 * @param artist - The artist row.
 * @returns The page's public data; throws on a database error.
 */
export async function readArtistPage(artist: ArtistRow) {
  const { id } = artist;
  const [claim, links, approved, publicIds, hidden, savedBio, imageUrl] = await Promise.all([
    findActiveClaim(id),
    getArtistLinks(artist),
    getVaultSourcesByStatus(id, "approved", true),
    getPublicSourceIds(id),
    getHiddenLinkSourceIds(id),
    getPublicSavedBio(id),
    getArtistPortrait(artist),
  ]);
  const [conflicting, about] = await Promise.all([
    getConflictingMusicSourceIds(id, approved),
    savedBio || claim?.status === "approved" ? null : getPublicArtistAbout(id),
  ]);
  const hiddenLinkSourceIds = [...new Set([...conflicting, ...hidden])];
  return {
    artist: projectPublicArtist(artist, savedBio ?? about?.bio ?? null),
    claimStatus: claim?.status ?? null,
    about,
    imageUrl,
    links: links.map(projectPublicLink),
    sources: projectPublicSources(approved, publicIds),
    hiddenLinkSourceIds,
    linkRevision: publicLinkRevision(artist, links, approved, hiddenLinkSourceIds),
  };
}
