import { sql } from "drizzle-orm";
import { reciprocalSourceEvidence } from "@/lib/addArtist/reciprocalSourceEvidence";
import type { ReciprocalArtistIdentity } from "@/lib/catalogIdentity/types";
import type { TransactionDb } from "@/lib/ownership/types";

/**
 * Records where a new artist's verified Deezer id came from. Mappings are
 * Spotify-anchored, so provenance always records the Deezer side of the pair.
 *
 * @param tx - The add's transaction.
 * @param artistId - The new artist.
 * @param deezerId - The artist's Deezer id.
 * @param identity - The Wikidata or MusicBrainz match that linked the two ids.
 * @param artistName - The artist's name, for the reasoning text.
 */
export async function recordReciprocalIdMapping(
  tx: TransactionDb,
  artistId: string,
  deezerId: string,
  identity: ReciprocalArtistIdentity,
  artistName: string,
): Promise<void> {
  const reasoning = `${reciprocalSourceEvidence(identity)} links Spotify and Deezer for ${artistName}`;
  await tx.execute(sql`
    INSERT INTO artist_id_mappings (artist_id, platform, platform_id, confidence, source, reasoning)
    VALUES (${artistId}, 'deezer', ${deezerId}, 'high'::confidence_level,
      ${identity.source}, ${reasoning})
  `);
}
