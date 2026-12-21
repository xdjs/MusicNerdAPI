import { NextResponse } from "next/server";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readStoriesRequest } from "@/lib/stories/readStoriesRequest";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";

/**
 * `GET /api/artist/{id}/stories/request`: the status URL a stories request hands out.
 * Public, like the stories read, and it never starts research.
 *
 * @param request - The request.
 * @param id - The artist id from the path.
 * @returns 200 `{ status: "ok", artistId, state, ... }`, or 400 / 404 / 500.
 */
export async function getStoriesRequestHandler(
  request: Request,
  id: string,
): Promise<NextResponse> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json(
      { status: "error", error: "artistId must be a UUID" },
      { status: 400, headers },
    );
  try {
    if (!(await getArtistById(id)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    return storiesRequestResponse(request, id, await readStoriesRequest(id));
  } catch (e) {
    console.error("[stories] request status error:", e);
    return NextResponse.json(
      { status: "error", error: "Stories are temporarily unavailable" },
      { status: 500, headers },
    );
  }
}
