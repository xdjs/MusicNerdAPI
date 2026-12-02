import { COUNTERPART_BUDGET_MS } from "@/lib/musicbrainz/const";
import { fetchArtistRelationUrls } from "@/lib/musicbrainz/fetchArtistRelationUrls";
import { fetchUrlOwners } from "@/lib/musicbrainz/fetchUrlOwners";
import { isMusicBrainzPlatformId } from "@/lib/musicbrainz/isMusicBrainzPlatformId";
import { pickCounterpartUrl } from "@/lib/musicbrainz/pickCounterpartUrl";
import { platformArtistUrl } from "@/lib/musicbrainz/platformArtistUrl";
import type { MusicBrainzCounterpart } from "@/lib/musicbrainz/types";
import type { MusicPlatform } from "@/lib/musicPlatform/types";

/**
 * An artist's id on the other catalog platform, from the exact source URL
 * MusicBrainz stores, as MusicNerdWeb resolved it when adding an artist. No
 * name search: the source URL must belong to one MusicBrainz artist, that
 * artist must hold exactly one URL for each platform, and the target URL must
 * belong to that same artist. Any malformed or ambiguous answer abstains. The
 * caller still verifies the id with the platform. Bounded by one budget,
 * because a user is waiting.
 *
 * @param sourcePlatform - The platform the artist was submitted from.
 * @param sourcePlatformId - Their id there.
 * @param targetPlatform - The other platform.
 * @returns The target id and the MusicBrainz id, or null. Never throws.
 */
export async function findMusicBrainzCounterpart(
  sourcePlatform: MusicPlatform,
  sourcePlatformId: string,
  targetPlatform: MusicPlatform,
): Promise<MusicBrainzCounterpart | null> {
  if (
    sourcePlatform === targetPlatform ||
    !isMusicBrainzPlatformId(sourcePlatform, sourcePlatformId)
  )
    return null;
  const deadline = Date.now() + COUNTERPART_BUDGET_MS;

  const sourceUrl = platformArtistUrl(sourcePlatform, sourcePlatformId);
  const sourceOwners = await fetchUrlOwners(sourceUrl, deadline);
  if (sourceOwners?.size !== 1) return null;
  const musicbrainzId = [...sourceOwners][0];

  const urls = await fetchArtistRelationUrls(musicbrainzId, deadline);
  if (!urls) return null;
  const target = pickCounterpartUrl(
    urls,
    { platform: sourcePlatform, platformId: sourcePlatformId, url: sourceUrl },
    targetPlatform,
  );
  if (!target) return null;

  const targetOwners = await fetchUrlOwners(target.url, deadline);
  if (targetOwners?.size !== 1 || !targetOwners.has(musicbrainzId)) return null;
  return { platformId: target.platformId, musicbrainzId };
}
