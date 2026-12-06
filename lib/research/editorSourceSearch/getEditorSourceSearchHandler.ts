import { NextResponse } from "next/server";
import { validateArtistEditRequest } from "@/lib/auth/validateArtistEditRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { editorSourceSearchResponse } from "@/lib/research/editorSourceSearch/editorSourceSearchResponse";
import { parseRequestId } from "@/lib/research/editorSourceSearch/parseRequestId";
import { readEditorSourceSearch } from "@/lib/research/editorSourceSearch/readEditorSourceSearch";

/**
 * `GET /api/artist/{id}/research/source-search?requestId=`: the phase of a
 * search the caller requested, and how many sources it has added.
 *
 * @param request - The request, with `requestId` in the query.
 * @param id - The artist in the path.
 * @returns 200 with the state, or a typed validation, access or not-found error.
 */
export async function getEditorSourceSearchHandler(request: Request, id: string) {
  const validated = await validateArtistEditRequest(request, id);
  if (validated instanceof NextResponse) return validated;
  const query = new URL(request.url).searchParams.get("requestId");
  const requestId = parseRequestId(query === null ? {} : { requestId: query });
  if (requestId instanceof NextResponse) return requestId;
  try {
    return editorSourceSearchResponse(
      await readEditorSourceSearch(requestId),
      validated,
      requestId,
    );
  } catch (e) {
    console.error("[research/source-search] Read error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't read that" },
      { status: 500, headers: getCorsHeaders() },
    );
  }
}
