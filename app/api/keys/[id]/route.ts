import { NextResponse } from "next/server";
import { deleteApiKeyHandler } from "@/lib/apiKeys/deleteApiKeyHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/**
 * CORS preflight.
 *
 * @returns 200 with the CORS headers.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: getCorsHeaders() });
}

/**
 * Revokes one of the signed-in user's API keys.
 *
 * @param request - The request; a Privy access token.
 * @param context - The route context.
 * @param context.params - Holds the key `id`.
 * @returns 200 `{ status }`; 401, 403 or 500.
 */
export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return deleteApiKeyHandler(request, id);
}
