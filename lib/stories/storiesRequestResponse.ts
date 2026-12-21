import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import type { StoriesRequest, StoryTarget } from "@/lib/stories/types";

/**
 * The response for a stories request in any state. While research runs it carries the
 * `statusUrl` to poll: this same path, read with GET, with the track and album asked about
 * in its query so the poll reports on the same thing.
 *
 * @param request - The request, for the URL the client reached us on.
 * @param artistId - The artist.
 * @param current - Where the stories stand.
 * @param status - The HTTP status.
 * @param target - The track and album asked about; neither for the artist.
 * @returns `{ status: "ok", artistId, state, ... }`.
 */
export function storiesRequestResponse(
  request: Request,
  artistId: string,
  current: StoriesRequest,
  status = 200,
  target: StoryTarget = { track: null, album: null },
): NextResponse {
  const statusUrl = new URL(`/api/artist/${artistId}/stories/request`, request.url);
  if (target.track) statusUrl.searchParams.set("track", target.track);
  if (target.album) statusUrl.searchParams.set("album", target.album);
  return NextResponse.json(
    {
      status: "ok",
      artistId,
      ...current,
      ...(current.state === "researching" ? { statusUrl: statusUrl.toString() } : {}),
    },
    { status, headers: { ...getCorsHeaders(), "Cache-Control": "no-store" } },
  );
}
