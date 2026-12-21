import { NextResponse } from "next/server";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import type { SongThenArtist, StoriesRequest, StoryCredit } from "@/lib/stories/types";

/**
 * The response for a stories request in any state. While research runs it carries the
 * `statusUrl` to poll: this same path, read with GET, with what was asked about in its query
 * so the poll reports on the same thing.
 *
 * @param request - The request, for the URL the client reached us on.
 * @param artistId - The artist.
 * @param current - Where the stories stand, with the song's other artists when it has any to name.
 * @param status - The HTTP status.
 * @param asked - What was asked about, as the status URL's query; a null is left out.
 * @returns `{ status: "ok", artistId, state, ... }`.
 */
export function storiesRequestResponse(
  request: Request,
  artistId: string,
  current: (StoriesRequest | SongThenArtist) & { credits?: StoryCredit[] },
  status = 200,
  asked: Record<string, string | null> = {},
): NextResponse {
  const statusUrl = new URL(`/api/artist/${artistId}/stories/request`, request.url);
  for (const [name, value] of Object.entries(asked))
    if (value) statusUrl.searchParams.set(name, value);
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
