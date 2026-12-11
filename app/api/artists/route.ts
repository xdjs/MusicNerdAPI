import { getArtistByNameHandler } from "@/lib/artists/getArtistByNameHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** The one artist that best matches a name.
 *
 * @param request - GET with `?name=`.
 * @returns `{ status, artist }`, or `{ status, error }` with 400, 404, 500 or 503.
 */
export async function GET(request: Request) {
  return getArtistByNameHandler(request);
}

/** Public preflight.
 *
 * @returns Empty CORS response.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}
