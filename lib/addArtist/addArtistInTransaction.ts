import { findSameNameDuplicate } from "@/lib/addArtist/findSameNameDuplicate";
import { getAddArtistOwnershipResponse } from "@/lib/addArtist/getAddArtistOwnershipResponse";
import { insertAddedArtist } from "@/lib/addArtist/insertAddedArtist";
import { queueDirectoryDiscovery } from "@/lib/addArtist/queueDirectoryDiscovery";
import { sortArtistPlatformIdentities } from "@/lib/addArtist/sortArtistPlatformIdentities";
import type { AddArtistBody, AddArtistContext } from "@/lib/addArtist/types";
import { acquireArtistNameLock } from "@/lib/artistLinks/acquireArtistNameLock";
import { acquirePlatformIdentityLock } from "@/lib/artistLinks/acquirePlatformIdentityLock";
import type { TransactionDb } from "@/lib/ownership/types";

/**
 * The add's transaction. Under advisory locks on both ids (and the name,
 * unless forced) it answers with an existing owner, a conflict or same-name
 * candidates, or inserts the artist and queues its directory research.
 *
 * @param tx - The transaction.
 * @param ctx - The add.
 * @returns The answer and, for a new artist, its creation time; null when a concurrent write won.
 */
export async function addArtistInTransaction(
  tx: TransactionDb,
  ctx: AddArtistContext,
): Promise<{ body: AddArtistBody; createdAt: string | null } | null> {
  const identities = sortArtistPlatformIdentities([
    ctx.submittedIdentity,
    ...(ctx.reciprocalIdentity ? [ctx.reciprocalIdentity] : []),
  ]);
  for (const identity of identities)
    await acquirePlatformIdentityLock(tx, identity.platform, identity.platformId);
  if (!ctx.forceCreate) await acquireArtistNameLock(tx, ctx.lcname);

  const owned = await getAddArtistOwnershipResponse(tx, ctx);
  if (owned) return { body: owned, createdAt: null };
  if (!ctx.forceCreate) {
    const sameName = await findSameNameDuplicate(tx, ctx);
    if (sameName) return { body: sameName, createdAt: null };
  }

  const newArtist = await insertAddedArtist(tx, ctx);
  if (!newArtist) {
    const ownedSince = await getAddArtistOwnershipResponse(tx, ctx);
    return ownedSince ? { body: ownedSince, createdAt: null } : null;
  }
  await queueDirectoryDiscovery(tx, newArtist.id, ctx.userId);
  return {
    body: {
      result: "created",
      artistId: newArtist.id,
      artistName: newArtist.name ?? "",
      message: "Success! You can now find this artist in our directory",
    },
    createdAt: newArtist.createdAt,
  };
}
