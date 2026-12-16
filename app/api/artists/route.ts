import { listArtistsHandler } from "@/lib/artists/listArtistsHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** Search by name or resolve a service track to ordered Music Nerd artist IDs.
 *
 * @param request - GET with a name or one service track and optional matching service artist.
 * @returns `{ status, artists }`, or `{ status, error }` with 400, 404, 409, 500 or 503.
 */
export async function GET(request: Request) {
  return listArtistsHandler(request);
}

/** Public preflight.
 *
 * @returns Empty CORS response.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}
