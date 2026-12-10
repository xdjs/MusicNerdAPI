import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/lib/auth/authenticateRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const paramsSchema = z.object({ artistId: z.uuid({ error: "artistId must be a UUID" }) });

/**
 * Validates a signed-in request about an artist that any Music Nerd user may
 * make: the path id is a UUID and the Privy access token maps to a user.
 *
 * @param request - The request, carrying `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @returns `{ artistId, userId }`, or a 400 or 401 with `{ status: "error", error }` and CORS headers.
 */
export async function validateSignedInArtistRequest(
  request: Request,
  id: string,
): Promise<{ artistId: string; userId: string } | NextResponse> {
  const params = paramsSchema.safeParse({ artistId: id });
  if (!params.success)
    return NextResponse.json(
      { status: "error", error: params.error.issues[0].message },
      { status: 400, headers: getCorsHeaders() },
    );
  const auth = await authenticateRequest(request);
  if (auth instanceof NextResponse) return auth;
  return { artistId: params.data.artistId, userId: auth.userId };
}
