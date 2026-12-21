import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { getStoriesRequestHandler } from "@/lib/stories/getStoriesRequestHandler";
import { postStoriesRequestHandler } from "@/lib/stories/postStoriesRequestHandler";

export const dynamic = "force-dynamic";

/**
 * CORS preflight for cross-origin clients.
 *
 * @returns 200 with the CORS headers.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: getCorsHeaders() });
}

/**
 * Where a stories request stands: the status URL that the
 * POST hands out (xdjs/MusicNerdWeb#1724). An API key or a Privy bearer token.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns `{ status: "ok", artistId, state, ... }`, or 400 / 401 / 404 / 500.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return getStoriesRequestHandler(request, (await context.params).id);
}

/**
 * An artist's stories in one call: returns them when there are some, otherwise starts or
 * rejoins the research and says where to poll. An API key or a Privy bearer token.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns 200 or 202 `{ status: "ok", artistId, state, ... }`, or 400 / 401 / 404 / 429 / 500.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return postStoriesRequestHandler(request, (await context.params).id);
}
