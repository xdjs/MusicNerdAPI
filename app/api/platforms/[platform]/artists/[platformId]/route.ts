import { getPlatformArtistHandler } from "@/lib/musicPlatform/getPlatformArtistHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** An artist as Spotify or Deezer has them. Public.
 *
 * @param _request - Public read request.
 * @param context - Route context.
 * @param context.params - The platform and the artist's id on it.
 * @returns `{ status, artist }`, or `{ status, error }` with 400, 404 or 503.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ platform: string; platformId: string }> },
) {
  const { platform, platformId } = await context.params;
  return getPlatformArtistHandler(platform, platformId);
}

/** Public read preflight.
 *
 * @returns Empty CORS response.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}
