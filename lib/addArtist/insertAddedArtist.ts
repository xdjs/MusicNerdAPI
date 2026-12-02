import { recordReciprocalIdMapping } from "@/lib/addArtist/recordReciprocalIdMapping";
import type { AddArtistContext } from "@/lib/addArtist/types";
import type { ArtistRow } from "@/lib/artists/types";
import { artists } from "@/lib/db/schema";
import type { MusicPlatform } from "@/lib/musicPlatform/types";
import type { TransactionDb } from "@/lib/ownership/types";

/**
 * Inserts the new artist with the submitted id and any verified id on the
 * other platform, and records that id's provenance.
 *
 * @param tx - The add's transaction, holding the identity locks.
 * @param ctx - The add.
 * @returns The new artist, or null when another write took one of the ids first.
 */
export async function insertAddedArtist(
  tx: TransactionDb,
  ctx: AddArtistContext,
): Promise<ArtistRow | null> {
  const { reciprocalIdentity } = ctx;
  const platformIds: Partial<Record<MusicPlatform, string>> = { [ctx.platform]: ctx.platformId };
  if (reciprocalIdentity) platformIds[reciprocalIdentity.platform] = reciprocalIdentity.platformId;
  const [newArtist] = await tx
    .insert(artists)
    .values({ ...platformIds, lcname: ctx.lcname, name: ctx.artistName, addedBy: ctx.userId })
    .onConflictDoNothing()
    .returning();
  if (!newArtist) return null;
  if (reciprocalIdentity && platformIds.deezer)
    await recordReciprocalIdMapping(
      tx,
      newArtist.id,
      platformIds.deezer,
      reciprocalIdentity,
      ctx.artistName,
    );
  return newArtist;
}
