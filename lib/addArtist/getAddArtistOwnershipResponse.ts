import { getIdentityOwnershipResponse } from "@/lib/addArtist/getIdentityOwnershipResponse";
import { resolvePlatformIdOwner } from "@/lib/addArtist/resolvePlatformIdOwner";
import type {
  AddArtistBody,
  AddArtistContext,
  PlatformIdOwnerResolution,
} from "@/lib/addArtist/types";
import type { TransactionDb } from "@/lib/ownership/types";

/**
 * Whether the submitted id, or the other platform's verified id, already
 * belongs to an artist: answers with that artist, a conflict, or same-name
 * candidates named after the platform artist.
 *
 * @param tx - The add's transaction, holding the identity locks.
 * @param ctx - The add.
 * @returns The answer, or null when neither id has an owner.
 */
export async function getAddArtistOwnershipResponse(
  tx: TransactionDb,
  ctx: AddArtistContext,
): Promise<AddArtistBody | null> {
  const { reciprocalIdentity } = ctx;
  const [submittedOwnership, reciprocalOwnership] = await Promise.all([
    resolvePlatformIdOwner(tx, ctx.platform, ctx.platformId),
    reciprocalIdentity
      ? resolvePlatformIdOwner(tx, reciprocalIdentity.platform, reciprocalIdentity.platformId)
      : Promise.resolve<PlatformIdOwnerResolution>({ status: "none" }),
  ]);
  const response = getIdentityOwnershipResponse({
    submittedIdentity: ctx.submittedIdentity,
    submittedOwnership,
    reciprocalIdentity,
    reciprocalOwnership,
    forceCreate: ctx.forceCreate,
  });
  return response?.result === "possible_duplicate"
    ? { ...response, artistName: ctx.artistName }
    : response;
}
