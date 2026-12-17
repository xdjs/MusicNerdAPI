import { getArtistHandler } from "@/lib/artistPage/getArtistHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** Everything an artist's public page shows, except Latest. Public.
 *
 * @param _request - Public read request.
 * @param context - Route context.
 * @param context.params - The artist's id.
 * @returns The artist, or `{ status, error }` with 400, 404 or 503.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return getArtistHandler((await context.params).id);
}

/** Public read preflight.
 *
 * @returns Empty CORS response.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}
