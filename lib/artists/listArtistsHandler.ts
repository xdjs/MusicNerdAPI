import { resolveTrackArtists } from "./resolveTrackArtists";
import { NextResponse } from "next/server";
import { InvalidArtistSearchQueryError } from "@/lib/artistSearch/InvalidArtistSearchQueryError";
import { ProviderIdentityConflictError } from "@/lib/artistSearch/ProviderIdentityConflictError";
import { ProviderSearchUnavailableError } from "@/lib/artistSearch/ProviderSearchUnavailableError";
import { listArtists } from "@/lib/artists/listArtists";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const MAX_NAME_LENGTH = 200;

/**
 * Handles GET /api/artists?name=&readOnly=: the same artists as search, best
 * first, each with an id and profile url unless `readOnly=true`.
 *
 * @param request - The GET request.
 * @returns 200 `{ status, artists }`, or 400, 409, 500 or 503 `{ status, error }`.
 */
export async function listArtistsHandler(request: Request): Promise<Response> {
  const headers = getCorsHeaders();
  const fail = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  const params = new URL(request.url).searchParams;
  if ([...params.keys()].some(key => /^(apple|deezer|spotify)(Artist|Track)$/i.test(key)))
    return resolveTrackArtists(params);
  const name = params.get("name")?.trim() ?? "";
  if (!name || name.length > MAX_NAME_LENGTH) return fail(400, "name is required");
  try {
    const artists = await listArtists(name, params.get("readOnly") === "true");
    return NextResponse.json({ status: "ok", artists }, { headers });
  } catch (error) {
    if (error instanceof InvalidArtistSearchQueryError) return fail(400, error.message);
    if (error instanceof ProviderIdentityConflictError) return fail(409, error.message);
    if (error instanceof ProviderSearchUnavailableError)
      return fail(503, "Artist search is unavailable");
    console.error("Error in list artists:", error);
    return fail(500, "Internal server error");
  }
}
