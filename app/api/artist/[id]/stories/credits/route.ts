import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { postStoryCreditsHandler } from "@/lib/stories/postStoryCreditsHandler";

export const dynamic = "force-dynamic";

/**
 * CORS preflight: players call this from the browser, on another origin.
 *
 * @returns 200 with the CORS headers.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: getCorsHeaders() });
}

/**
 * Link stories among the artists credited on one song (xdjs/MusicNerdWeb#1724). Any
 * signed-in user, with a Privy bearer token.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns 200 `{ status: "ok", linked }`, or 400 / 401 / 500.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return postStoryCreditsHandler(request, (await context.params).id);
}
