import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { postPlaybackHandler } from "@/lib/stories/playback/postPlaybackHandler";

/**
 * Preflight for cross-origin playback clients.
 *
 * @returns Allowed methods and headers.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}

/**
 * Read reviewed playback stories for a typed artist or recording.
 *
 * @param request - Playback identifiers and presentation filters.
 * @returns Public stories with their coverage or a flat error.
 */
export async function POST(request: Request) {
  return postPlaybackHandler(request);
}
