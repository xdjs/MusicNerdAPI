import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import type { StoriesRequest } from "@/lib/stories/types";

/**
 * The response for a stories request in any state. While research runs it carries the
 * `statusUrl` to poll: this same path, read with GET.
 *
 * @param request - The request, for the URL the client reached us on.
 * @param artistId - The artist.
 * @param current - Where the artist's stories stand.
 * @param status - The HTTP status.
 * @returns `{ status: "ok", artistId, state, ... }`.
 */
export function storiesRequestResponse(
  request: Request,
  artistId: string,
  current: StoriesRequest,
  status = 200,
): NextResponse {
  const statusUrl = new URL(`/api/artist/${artistId}/stories/request`, request.url).toString();
  return NextResponse.json(
    {
      status: "ok",
      artistId,
      ...current,
      ...(current.state === "researching" ? { statusUrl } : {}),
    },
    { status, headers: { ...getCorsHeaders(), "Cache-Control": "no-store" } },
  );
}
