import { getArtistLlmsTextHandler } from "@/lib/publicLore/getArtistLlmsTextHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/** A claimed artist's Lore as Markdown with its sources. Public.
 *
 * @param _request - Public read request.
 * @param context - Route context.
 * @param context.params - The artist's id.
 * @returns The Markdown, or plain text with 404 or 503.
 */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  return getArtistLlmsTextHandler((await context.params).id);
}

/** Public read preflight.
 *
 * @returns Empty CORS response.
 */
export function OPTIONS() {
  return new Response(null, { status: 204, headers: getCorsHeaders() });
}
