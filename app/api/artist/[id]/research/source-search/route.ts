import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { getEditorSourceSearchHandler } from "@/lib/research/editorSourceSearch/getEditorSourceSearchHandler";
import { postEditorSourceSearchHandler } from "@/lib/research/editorSourceSearch/postEditorSourceSearchHandler";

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
 * Queue the editor's web source search for the artist.
 * Requires the approved claimant or administrator's Privy bearer token.
 *
 * @param request - The request, with `{ requestId }`.
 * @param context - The route context.
 * @param context.params - The artist identity.
 * @returns The search state, or a typed validation, access, conflict or cooldown error.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return postEditorSourceSearchHandler(request, id);
}

/**
 * Read the progress of a source search the caller requested.
 * Requires the approved claimant or administrator's Privy bearer token.
 *
 * @param request - The request, with `requestId` in the query.
 * @param context - The route context.
 * @param context.params - The artist identity.
 * @returns The search state, or a typed validation, access or not-found error.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return getEditorSourceSearchHandler(request, id);
}
