import { normaliseArtistName } from "@/lib/artistLookups/normaliseArtistName";
import { getLinkCount } from "@/lib/artistSearch/getLinkCount";
import { searchForArtistByProviderId } from "@/lib/artistSearch/searchForArtistByProviderId";
import type {
  ArtistSearchRow,
  ExternalSearchArtistResult,
  LocalSearchArtistResult,
} from "@/lib/artistSearch/types";
import { db } from "@/lib/db/db";
import { artists } from "@/lib/db/schema";
import type { MusicPlatform } from "@/lib/musicPlatform/types";

/**
 * Adds a Spotify or Deezer artist from search as a bare Music Nerd artist (its
 * name and that platform's id; no research), or reuses the artist that
 * already holds the id, so each platform id has one artist.
 *
 * @param external - The search result not yet in Music Nerd.
 * @returns The same result as a Music Nerd artist, with its id.
 */
export async function addExternalArtist(
  external: ExternalSearchArtistResult,
): Promise<LocalSearchArtistResult> {
  const platform = external.platform as MusicPlatform;
  const [added] = await db
    .insert(artists)
    .values({
      name: external.name,
      lcname: normaliseArtistName(external.name),
      [platform]: external.platformId,
    })
    .onConflictDoNothing()
    .returning();
  const row: Partial<ArtistSearchRow> | undefined =
    added ?? (await searchForArtistByProviderId(platform, external.platformId))[0];
  if (!row) throw new Error(`Couldn't add or find ${platform} ${external.platformId}`);
  const columns: ArtistSearchRow = {
    id: row.id!,
    name: row.name ?? external.name,
    spotify: row.spotify ?? null,
    deezer: row.deezer ?? null,
    bandcamp: row.bandcamp ?? null,
    youtube: row.youtube ?? null,
    youtubechannel: row.youtubechannel ?? null,
    instagram: row.instagram ?? null,
    x: row.x ?? null,
    facebook: row.facebook ?? null,
    tiktok: row.tiktok ?? null,
    customImage: row.customImage ?? null,
    match_type: 0,
  };
  return {
    ...columns,
    bio: null,
    isExternalOnly: false,
    imageUrl: external.imageUrl,
    matchScore: external.matchScore,
    linkCount: getLinkCount(columns),
  };
}
