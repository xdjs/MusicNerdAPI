import { NextResponse } from "next/server";
import { InvalidArtistSearchQueryError } from "@/lib/artistSearch/InvalidArtistSearchQueryError";
import { ProviderSearchUnavailableError } from "@/lib/artistSearch/ProviderSearchUnavailableError";
import { searchArtists } from "@/lib/artistSearch/searchArtists";
import { withArtistIds } from "@/lib/artistSearch/withArtistIds";
import { withProfileUrl } from "@/lib/artists/withProfileUrl";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const MAX_NAME_LENGTH = 200;

/**
 * Handles GET /api/artists?name=: the same artists as search, best first,
 * each with an id and its musicnerd.net profile url.
 *
 * @param request - The GET request.
 * @returns 200 `{ status, artists }`, or 400, 500 or 503 `{ status, error }`.
 */
export async function listArtistsHandler(request: Request): Promise<Response> {
  const headers = getCorsHeaders();
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  const name = new URL(request.url).searchParams.get("name")?.trim() ?? "";
  if (!name || name.length > MAX_NAME_LENGTH) return fail(400, "name is required");
  try {
    const artists = await withArtistIds(await searchArtists(name, []));
    return NextResponse.json({ status: "ok", artists: artists.map(withProfileUrl) }, { headers });
  } catch (error) {
    if (error instanceof InvalidArtistSearchQueryError) return fail(400, error.message);
    if (error instanceof ProviderSearchUnavailableError)
      return fail(503, "Artist search is unavailable");
    console.error("Error in list artists:", error);
    return fail(500, "Internal server error");
  }
}
