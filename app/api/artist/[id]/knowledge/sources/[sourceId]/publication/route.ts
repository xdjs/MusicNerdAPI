import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { patchSourcePublicationHandler } from "@/lib/vaultSources/patchSourcePublicationHandler";

export const dynamic = "force-dynamic";

/**
 * CORS preflight for authenticated cross-origin clients.
 *
 * @returns 200 with the CORS headers.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: getCorsHeaders() });
}

/**
 * Set whether an approved source is public, private or follows the artist's claim.
 * Requires an administrator's Privy bearer token.
 *
 * @param request - The request, with `{ publication, expectedUpdatedAt }`.
 * @param context - The route context.
 * @param context.params - The artist and source identity.
 * @returns 200, or a typed validation, access, not-found or conflict error.
 */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; sourceId: string }> },
) {
  const { id, sourceId } = await context.params;
  return patchSourcePublicationHandler(request, id, sourceId);
}
