import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { getArtistStoriesHandler } from "@/lib/stories/getArtistStoriesHandler";
import { postArtistStoriesHandler } from "@/lib/stories/postArtistStoriesHandler";

export const dynamic = "force-dynamic";

/**
 * CORS preflight: MusicNerdWeb and MNTV call this from the browser, on another origin.
 *
 * @returns 200 with the CORS headers.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: getCorsHeaders() });
}

/**
 * An artist's stories (xdjs/MusicNerdWeb#1724): public, in order, with whether a
 * new set is being made.
 *
 * @param _request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns `{ status: "ok", artistId, generatedAt, regenerating, stories }`, or 400 / 404 / 500.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return getArtistStoriesHandler((await context.params).id);
}

/**
 * Regenerate an artist's stories: queues a background job. The claimant or an
 * admin must send a Privy bearer token.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns 202 `{ status: "ok", jobId, alreadyRunning }`, or 400 / 401 / 403 / 404 / 500.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return postArtistStoriesHandler(request, (await context.params).id);
}
