import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { getRecordingArtistsHandler } from "@/lib/recordings/getRecordingArtistsHandler";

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
 * The Music Nerd artists on a recording, by its ISRC (xdjs/MusicNerdWeb#1724). Any signed-in
 * user.
 *
 * @param request - The request.
 * @param context - The route context.
 * @param context.params - Holds the recording's `isrc`.
 * @returns 200 `{ status: "ok", artists, via }`, or 400 / 401 / 503.
 */
export async function GET(request: Request, context: { params: Promise<{ isrc: string }> }) {
  return getRecordingArtistsHandler(request, (await context.params).isrc);
}
