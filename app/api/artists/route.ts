import { listArtistsHandler } from "@/lib/artists/listArtistsHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** Artists matching a name, best first, each with an id and profile url.
 *
 * @param request - GET with `?name=`.
 * @returns `{ status, artists }`, or `{ status, error }` with 400, 500 or 503.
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
