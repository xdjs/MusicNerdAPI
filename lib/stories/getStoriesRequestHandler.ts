import { NextResponse } from "next/server";
import { getArtistById } from "@/lib/artists/getArtistById";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { advanceSongThenArtist } from "@/lib/stories/advanceSongThenArtist";
import { creditedOnSong } from "@/lib/stories/creditedOnSong";
import { readSongThenArtist } from "@/lib/stories/readSongThenArtist";
import { readStoriesRequest } from "@/lib/stories/readStoriesRequest";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";
import { validateStoriesRequestQuery } from "@/lib/stories/validateStoriesRequestQuery";

/**
 * `GET /api/artist/{id}/stories/request`: the status URL a stories request hands out, for
 * the same signed-in caller (endpoints require sign-in by default, Sweetman, 2026-12-18).
 * With `track` and/or `album` in the query it reports on that song or album, as the status
 * URL of such a request does. It starts research in one case only: a "song, then the artist"
 * poll (`then=artist`) starts the artist's research once the song's job has finished, since
 * an artist has one live job and the two cannot be queued together. It never starts a
 * song's research: only the POST confirms a song.
 *
 * @param request - The request, carrying `x-api-key` or `Authorization: Bearer <Privy access
 *   token>`; its query may carry `track`, `album`, `then`, `isrc` and `song`.
 * @param id - The artist id from the path.
 * @returns 200 `{ status: "ok", artistId, state, ... }`, or 400 / 401 / 404 / 500.
 */
export async function getStoriesRequestHandler(
  request: Request,
  id: string,
): Promise<NextResponse> {
  const headers = { ...getCorsHeaders(), "Cache-Control": "no-store" };
  try {
    const validated = await validateSignedInArtistRequest(request, id);
    if (validated instanceof NextResponse) return validated;
    const parsed = validateStoriesRequestQuery(new URL(request.url).searchParams);
    if (parsed instanceof NextResponse) return parsed;
    const { target, then, isrc, song } = parsed;
    if (!(await getArtistById(id)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    if (!then)
      return storiesRequestResponse(request, id, await readStoriesRequest(id, target), 200, target);
    const moved = await advanceSongThenArtist(id, target, {
      song: false,
      credits: async () => (await creditedOnSong(id, song, isrc)).map(artist => artist.id),
    });
    // At today's limit with nothing to return, a poll still reports where things stand.
    return storiesRequestResponse(
      request,
      id,
      moved ?? (await readSongThenArtist(id, target)),
      200,
      { ...target, isrc, song, then },
    );
  } catch (e) {
    console.error("[stories] request status error:", e);
    return NextResponse.json(
      { status: "error", error: "Stories are temporarily unavailable" },
      { status: 500, headers },
    );
  }
}
