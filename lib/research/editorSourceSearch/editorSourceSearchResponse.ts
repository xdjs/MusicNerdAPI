import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import type { EditorSourceSearch } from "@/lib/research/editorSourceSearch/types";

/**
 * The response for a search the caller may see: its state when it is theirs
 * and for this artist, otherwise 404 so a requestId reveals nothing.
 *
 * @param search - The search found by requestId, or null.
 * @param caller - The artist in the path and the authenticated user.
 * @param requestId - The request key, echoed.
 * @returns 200 with the state, or 404.
 */
export function editorSourceSearchResponse(
  search: EditorSourceSearch | null,
  caller: { artistId: string; userId: string },
  requestId: string,
): NextResponse {
  const headers = getCorsHeaders();
  if (!search || search.artistId !== caller.artistId || search.requesterId !== caller.userId)
    return NextResponse.json(
      { status: "error", error: "Search not found" },
      { status: 404, headers },
    );
  const { jobId, phase, count } = search;
  return NextResponse.json({ status: "ok", jobId, requestId, phase, count }, { headers });
}
