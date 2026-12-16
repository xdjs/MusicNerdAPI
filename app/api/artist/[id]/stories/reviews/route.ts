import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { factReviewHandler } from "@/lib/stories/facts/factReviewHandler";
export const dynamic = "force-dynamic";

/**
 * CORS preflight for an authenticated client.
 *
 * @returns Allowed methods and headers.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}

/**
 * Read the current private fact inbox.
 *
 * @param request - Access token and optional cursor and queue filters.
 * @param context - The linked Music Nerd artist.
 * @param context.params - Route parameters supplied by Next.js.
 * @returns A page of reviewable facts or a flat error.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return factReviewHandler(request, (await context.params).id);
}

/**
 * Submit an authenticated review for an exact revision.
 *
 * @param request - Access token, linked artist and versioned action.
 * @param context - The linked Music Nerd artist.
 * @param context.params - Route parameters supplied by Next.js.
 * @returns An append receipt or a flat error.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return factReviewHandler(request, (await context.params).id);
}
