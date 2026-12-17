import { getDirectoryHandler } from "@/lib/artistDirectory/getDirectoryHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** Every artist's id, one page at a time. Public.
 *
 * @param request - GET with optional `limit` and `offset`.
 * @returns `{ status, total, artists }`, or `{ status, error }` with 400 or 503.
 */
export async function GET(request: Request) {
  return getDirectoryHandler(request);
}

/** Public read preflight.
 *
 * @returns Empty CORS response.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}
