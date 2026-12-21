import { NextResponse } from "next/server";
import { getArtistById } from "@/lib/artists/getArtistById";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readStoriesRequest } from "@/lib/stories/readStoriesRequest";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";
import { storyResearchLimitReached } from "@/lib/stories/storyResearchLimitReached";
import { verifiedSongTitle } from "@/lib/stories/verifiedSongTitle";

/**
 * `POST /api/artist/{id}/stories/request`: one call for a client that wants stories
 * (Sleevenote, 2026-12-21). Returns them when there are some. When there are none it starts
 * the research, or rejoins the live job, and says where to poll. Something researched with
 * nothing reliable found, or whose research just failed, is told so and no new run is bought
 * (`latestStoriesJob`). No body asks about the artist. A body with an `album` asks about that
 * record, and one with a `track` about that song: a song must come with its `song` (Spotify
 * track ID) or `isrc`, and is researched only under the title that confirms
 * (`verifiedSongTitle`), never the caller's spelling.
 *
 * @param request - The request, carrying `x-api-key` or `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @returns 200 `{ status: "ok", artistId, state, ... }`, 202 while researching, or 400 / 401 / 404 / 429 / 500.
 */
export async function postStoriesRequestHandler(
  request: Request,
  id: string,
): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const invalid = (error: string) =>
    NextResponse.json({ status: "error", error }, { status: 400, headers });
  try {
    const validated = await validateSignedInArtistRequest(request, id);
    if (validated instanceof NextResponse) return validated;
    const { artistId } = validated;
    const body = await readStoryTargetBody(request);
    if (!body)
      return invalid(
        "track and album must be strings of at most 200 characters; song a Spotify track ID; isrc a recording code",
      );
    if (body.track && !(body.song || body.isrc))
      return invalid("track needs its song (a Spotify track ID) or its isrc");
    if (!(await getArtistById(artistId)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    const track = body.track
      ? await verifiedSongTitle(artistId, body.track, body.song, body.isrc)
      : null;
    if (body.track && !track) return invalid("song must be a track by this artist with this title");
    // The album stays beside a song as context for the read; the song is what is asked about.
    // An album asked about on its own is researched under the title as sent, exactly as
    // `postArtistStoriesHandler` does: the API has no check for a record yet.
    const target = { track, album: body.album };
    const current = await readStoriesRequest(artistId, target);
    if (current.state !== "not_started")
      return storiesRequestResponse(
        request,
        artistId,
        current,
        current.state === "researching" ? 202 : 200,
        target,
      );
    // The day's research allowance only ever refuses a new run, never a read or a rejoin.
    if (await storyResearchLimitReached())
      return NextResponse.json(
        { status: "error", error: "Story research has reached today's limit" },
        { status: 429, headers },
      );
    // A song's stories belong to the song alone: no album rides along into its research.
    const job = await queueStoriesGenerate(
      artistId,
      track ? { track, album: null } : target,
      [],
      !!track,
    );
    console.info("[stories] request", { ...validated, ...job });
    return storiesRequestResponse(
      request,
      artistId,
      { ...current, state: "researching", jobId: job.jobId },
      202,
      target,
    );
  } catch (e) {
    console.error("[stories] request error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't start that" },
      { status: 500, headers },
    );
  }
}
