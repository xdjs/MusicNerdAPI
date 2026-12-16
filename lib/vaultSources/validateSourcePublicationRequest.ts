import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateAdmin } from "@/lib/auth/authenticateAdmin";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { getVaultSourceByIdAndArtist } from "@/lib/vault/getVaultSourceByIdAndArtist";

const paramsSchema = z.object({
  artistId: z.uuid({ error: "artistId must be a UUID" }),
  sourceId: z.uuid({ error: "sourceId must be a UUID" }),
});

/**
 * Validates an admin's request to set a source's publication: both path ids
 * are UUIDs, the caller is an admin, and the source belongs to the artist.
 *
 * @param request - The request, carrying `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @param sourceId - The source id from the path.
 * @returns `{ userId, artistId, sourceId }`, or a 400, 401, 403 or 404 response.
 */
export async function validateSourcePublicationRequest(
  request: Request,
  id: string,
  sourceId: string,
): Promise<{ userId: string; artistId: string; sourceId: string } | NextResponse> {
  const headers = getCorsHeaders();
  const params = paramsSchema.safeParse({ artistId: id, sourceId });
  if (!params.success)
    return NextResponse.json(
      { status: "error", error: params.error.issues[0].message },
      { status: 400, headers },
    );
  const auth = await authenticateAdmin(request);
  if (auth instanceof NextResponse) return auth;
  if (!(await getVaultSourceByIdAndArtist(params.data.sourceId, params.data.artistId)))
    return NextResponse.json(
      { status: "error", error: "Source not found" },
      { status: 404, headers },
    );
  return { userId: auth.userId, ...params.data };
}
