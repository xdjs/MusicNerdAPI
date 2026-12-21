import { NextResponse } from "next/server";
import { z } from "zod";
import { getArtistById } from "@/lib/artists/getArtistById";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { readStoriesRequest } from "@/lib/stories/readStoriesRequest";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";
import { validateStoriesQuery } from "@/lib/stories/validateStoriesQuery";

/**
 * `GET /api/artist/{id}/stories/request`: the status URL a stories request hands out.
 * Public, like the stories read, and it never starts research. With `track` and/or `album`
 * in the query it reports on that song or album, as the status URL of such a request does.
 *
 * @param request - The request; its query may carry `track` and `album`.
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
  const parsed = validateStoriesQuery(new URL(request.url).searchParams);
  if (parsed instanceof NextResponse) return parsed;
  const { target } = parsed;
  try {
    if (!(await getArtistById(id)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    return storiesRequestResponse(request, id, await readStoriesRequest(id, target), 200, target);
  } catch (e) {
    console.error("[stories] request status error:", e);
    return NextResponse.json(
      { status: "error", error: "Stories are temporarily unavailable" },
      { status: 500, headers },
    );
  }
}
