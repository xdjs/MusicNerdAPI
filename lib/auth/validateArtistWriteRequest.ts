import { NextResponse } from "next/server";
import { z } from "zod";
import { validateArtistEditRequest } from "@/lib/auth/validateArtistEditRequest";
import { db } from "@/lib/db/db";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { findApprovedClaim } from "@/lib/ownership/findApprovedClaim";

/**
 * Validates a signed-in request to write to an artist, in one call: the path
 * id is a UUID, the approved claim is read, then the user must be the claimant
 * or an admin. The claim is read before authorization, so a claim that changes
 * meanwhile fails the write's fence instead of passing it.
 *
 * @param request - The request, carrying `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @returns `{ artistId, userId, expectedClaimId }`, or a 400, 401 or 403 with `{ status: "error", error }`.
 */
export async function validateArtistWriteRequest(
  request: Request,
  id: string,
): Promise<{ artistId: string; userId: string; expectedClaimId: string | null } | NextResponse> {
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json(
      { status: "error", error: "artistId must be a UUID" },
      { status: 400, headers: getCorsHeaders() },
    );
  const expectedClaimId = (await findApprovedClaim(db, id))?.id ?? null;
  const auth = await validateArtistEditRequest(request, id);
  if (auth instanceof NextResponse) return auth;
  return { ...auth, expectedClaimId };
}
