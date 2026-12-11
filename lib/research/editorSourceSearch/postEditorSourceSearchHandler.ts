import { NextResponse } from "next/server";
import { getArtistById } from "@/lib/artists/getArtistById";
import { validateArtistEditRequest } from "@/lib/auth/validateArtistEditRequest";
import { db } from "@/lib/db/db";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { findApprovedClaim } from "@/lib/ownership/findApprovedClaim";
import { withArtistOperation } from "@/lib/ownership/withArtistOperation";
import { editorSourceSearchResponse } from "@/lib/research/editorSourceSearch/editorSourceSearchResponse";
import { parseRequestId } from "@/lib/research/editorSourceSearch/parseRequestId";
import { queueEditorSourceSearch } from "@/lib/research/editorSourceSearch/queueEditorSourceSearch";
import { readEditorSourceSearch } from "@/lib/research/editorSourceSearch/readEditorSourceSearch";
import { pluralize } from "@/lib/text/pluralize";

/**
 * `POST /api/artist/{id}/research/source-search`: queue the editor's web
 * source search as the caller, or return the one this requestId already started.
 *
 * @param request - The request, with `{ requestId }`.
 * @param id - The artist in the path.
 * @returns 200 with the state, or a typed validation, access, not-found, conflict or cooldown error.
 */
export async function postEditorSourceSearchHandler(request: Request, id: string) {
  const headers = getCorsHeaders();
  const validated = await validateArtistEditRequest(request, id);
  if (validated instanceof NextResponse) return validated;
  const requestId = parseRequestId(await request.json().catch(() => null));
  if (requestId instanceof NextResponse) return requestId;
  try {
    const existing = await readEditorSourceSearch(requestId);
    if (existing) return editorSourceSearchResponse(existing, validated, requestId);
    const { artistId, userId } = validated;
    if (!(await getArtistById(artistId)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    const claimId = (await findApprovedClaim(db, artistId))?.id ?? null;
    const result = await withArtistOperation(
      artistId,
      { userId, expectedClaimId: claimId, trigger: "editor_search" },
      () => queueEditorSourceSearch(artistId, { claimId, requestId, userId }),
    );
    if (result.kind === "queued") {
      const search = { jobId: result.jobId, artistId, requesterId: userId };
      return editorSourceSearchResponse(
        { ...search, phase: "pending", count: 0 },
        validated,
        requestId,
      );
    }
    if (result.kind === "cooldown") {
      const mins = Math.ceil(result.retryAfterS / 60);
      const error = `Sources were searched recently. Try again in ${mins} ${pluralize(mins, "minute", "minutes")}.`;
      return NextResponse.json(
        { status: "error", error },
        { status: 429, headers: { ...headers, "Retry-After": String(result.retryAfterS) } },
      );
    }
    const raced = await readEditorSourceSearch(requestId);
    if (raced) return editorSourceSearchResponse(raced, validated, requestId);
    return NextResponse.json(
      { status: "error", error: "A source search is already running for this artist" },
      { status: 409, headers },
    );
  } catch (e) {
    console.error("[research/source-search] Error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't start that" },
      { status: 500, headers },
    );
  }
}
