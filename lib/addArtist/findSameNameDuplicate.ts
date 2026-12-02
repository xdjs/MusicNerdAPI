import { asc, eq } from "drizzle-orm";
import { ADD_ARTIST_CANDIDATE_LIMIT } from "@/lib/addArtist/const";
import { toAddArtistCandidate } from "@/lib/addArtist/toAddArtistCandidate";
import type { AddArtistBody, AddArtistContext } from "@/lib/addArtist/types";
import { artists } from "@/lib/db/schema";
import type { TransactionDb } from "@/lib/ownership/types";

/**
 * Offers the artists already in the directory under the same name, oldest
 * first, so the user can pick one or confirm a separate artist.
 *
 * @param tx - The add's transaction, holding the name lock.
 * @param ctx - The add.
 * @returns A `possible_duplicate` answer, or null when no artist has the name.
 */
export async function findSameNameDuplicate(
  tx: TransactionDb,
  ctx: AddArtistContext,
): Promise<AddArtistBody | null> {
  const sameName = await tx.query.artists.findMany({
    where: eq(artists.lcname, ctx.lcname),
    orderBy: [asc(artists.createdAt), asc(artists.id)],
    limit: ADD_ARTIST_CANDIDATE_LIMIT,
    columns: { id: true, name: true, spotify: true, deezer: true, customImage: true },
  });
  if (sameName.length === 0) return null;
  return {
    result: "possible_duplicate",
    candidates: sameName.map(toAddArtistCandidate),
    artistName: ctx.artistName,
    platform: ctx.platform,
    platformId: ctx.platformId,
    message:
      "We found an artist with the same name. Choose the existing artist or confirm this is a different artist.",
  };
}
