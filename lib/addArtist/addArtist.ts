import { addArtistInTransaction } from "@/lib/addArtist/addArtistInTransaction";
import type { AddArtistOutcome, RefusedAddArtist } from "@/lib/addArtist/types";
import { normaliseArtistName } from "@/lib/artistLookups/normaliseArtistName";
import { findReciprocalArtistIdentity } from "@/lib/catalogIdentity/findReciprocalArtistIdentity";
import { getArtistIdentity } from "@/lib/catalogIdentity/getArtistIdentity";
import { db } from "@/lib/db/db";
import type { MusicPlatform } from "@/lib/musicPlatform/types";

const RACE_ERROR =
  "The artist could not be created because another record changed at the same time. Please try again.";

/**
 * Adds an artist from a Spotify or Deezer id, as MusicNerdWeb's `addArtist`
 * did. The platform confirms the id and name; Wikidata or MusicBrainz may
 * supply the other platform's verified id. The rest happens in one
 * transaction (`addArtistInTransaction`).
 *
 * @param userId - The signed-in user adding the artist.
 * @param input - The platform, the id and whether to add a separate artist despite a same-name one.
 * @param input.platform - `spotify` or `deezer`.
 * @param input.platformId - The submitted id.
 * @param input.forceCreate - Add a separate artist.
 * @returns The outcome, or a 404/409 refusal. Throws on anything else.
 */
export async function addArtist(
  userId: string,
  input: { platform: MusicPlatform; platformId: string; forceCreate: boolean },
): Promise<AddArtistOutcome | RefusedAddArtist> {
  const { platform, forceCreate } = input;
  const platformArtist = await getArtistIdentity(platform, input.platformId);
  const platformId = platformArtist?.platformId?.trim();
  if (!platformArtist?.name || !platformId)
    return { status: 404, error: `Could not find artist on ${platform}` };

  const artistName = platformArtist.name;
  const reciprocalIdentity = await findReciprocalArtistIdentity({
    platform,
    platformId,
    name: artistName,
  });
  const ctx = {
    userId,
    platform,
    platformId,
    artistName,
    lcname: normaliseArtistName(artistName),
    forceCreate,
    submittedIdentity: { platform, platformId },
    reciprocalIdentity,
  };

  const result = await db.transaction(tx => addArtistInTransaction(tx, ctx));
  if (!result) return { status: 409, error: RACE_ERROR };
  const { body, createdAt } = result;
  return body.result === "created" ? { body, created: { createdAt, platformId } } : { body };
}
