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
 * An artist's stories (xdjs/MusicNerdWeb#1724): public, newest first, with whether a
 * new set is being made; `track` and `album` in the query ask for that track's or album's.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns `{ status: "ok", artistId, level, generatedAt, regenerating, stories }`, or 400 / 404 / 500.
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return getArtistStoriesHandler(request, (await context.params).id);
}

/**
 * Regenerate an artist's stories: queues a background job. Any signed-in user,
 * with a Privy bearer token.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the artist `id`.
 * @returns 202 `{ status: "ok", jobId, alreadyRunning }`, or 400 / 401 / 404 / 500.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return postArtistStoriesHandler(request, (await context.params).id);
}
