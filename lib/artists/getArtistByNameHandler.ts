import { NextResponse } from "next/server";
import { addExternalArtist } from "@/lib/artistSearch/addExternalArtist";
import { ProviderSearchUnavailableError } from "@/lib/artistSearch/ProviderSearchUnavailableError";
import { searchArtists } from "@/lib/artistSearch/searchArtists";
import { toArtistMatch } from "@/lib/artists/toArtistMatch";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const MAX_NAME_LENGTH = 200;

/**
 * Handles GET /api/artists?name=: the top search result for `name`, added to
 * Music Nerd first when it is only on Deezer or Spotify.
 *
 * @param request - The GET request.
 * @returns 200 `{ status, artist }`, or 400, 404, 500 or 503 `{ status, error }`.
 */
export async function getArtistByNameHandler(request: Request): Promise<Response> {
  const headers = getCorsHeaders();
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  const name = new URL(request.url).searchParams.get("name")?.trim() ?? "";
  if (!name || name.length > MAX_NAME_LENGTH) return fail(400, "name is required");
  try {
    const [top] = await searchArtists(name, []);
    if (!top) return fail(404, "Artist not found");
    const artist = top.isExternalOnly ? await addExternalArtist(top) : top;
    return NextResponse.json({ status: "ok", artist: toArtistMatch(artist) }, { headers });
  } catch (error) {
    if (error instanceof ProviderSearchUnavailableError)
      return fail(503, "Artist search is unavailable");
    console.error("Error in get artist by name:", error);
    return fail(500, "Internal server error");
  }
}
