import { NextResponse } from "next/server";
import { getArtistById } from "@/lib/artists/getArtistById";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { advanceSongThenArtist } from "@/lib/stories/advanceSongThenArtist";
import { creditedOnSong } from "@/lib/stories/creditedOnSong";
import { linkStoriesAmong } from "@/lib/stories/linkStoriesAmong";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readStoriesRequest } from "@/lib/stories/readStoriesRequest";
import { readStoriesRequestBody } from "@/lib/stories/readStoriesRequestBody";
import { storiesRequestResponse } from "@/lib/stories/storiesRequestResponse";
import { storyResearchLimitReached } from "@/lib/stories/storyResearchLimitReached";
import { verifiedSongTitle } from "@/lib/stories/verifiedSongTitle";

/**
 * `POST /api/artist/{id}/stories/request`: one call for a client that wants stories
 * (Sleevenote, 2026-12-21). What the request names decides what is read and researched
 * (Pete, 2026-12-21):
 *
 * - no body: the artist's stories;
 * - an `album`: that record's, with the artist's after;
 * - a `track` with its `song` (Spotify track ID) or `isrc`: that song's, and nothing of the
 *   artist's;
 * - the same with `then: "artist"`: the song's, then the artist's, researching whichever is
 *   missing, the song first (`advanceSongThenArtist`).
 *
 * Stories are returned when there are some. When there are none research starts, or the live
 * job is rejoined, and the response says where to poll. Something researched with nothing
 * reliable found, or whose research just failed, is told so and no new run is bought
 * (`latestStoriesJob`). A song is researched only under the title a music service confirms
 * (`verifiedSongTitle`), never the caller's spelling. A named song also brings back the
 * other artists credited on it, read from the recording, and links stories they already
 * share (`linkStoriesAmong`); none of them is researched from here.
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
  const refuse = (status: number, error: string) =>
    NextResponse.json({ status: "error", error }, { status, headers });
  try {
    const validated = await validateSignedInArtistRequest(request, id);
    if (validated instanceof NextResponse) return validated;
    const { artistId } = validated;
    const body = await readStoriesRequestBody(request);
    if (!body)
      return refuse(
        400,
        'track and album must be strings of at most 200 characters; song a Spotify track ID; isrc a recording code; then "artist", with a track',
      );
    const { song, isrc, then } = body;
    if (body.track && !(song || isrc))
      return refuse(400, "track needs its song (a Spotify track ID) or its isrc");
    if (!(await getArtistById(artistId))) return refuse(404, "Artist not found");
    const track = body.track ? await verifiedSongTitle(artistId, body.track, song, isrc) : null;
    // A song asked for alone must be confirmed; before the artist, the artist still follows.
    if (body.track && !track && !then)
      return refuse(400, "song must be a track by this artist with this title");
    const credited = track ? await creditedOnSong(artistId, song, isrc) : [];
    const ids = credited.map(artist => artist.id);
    if (ids.length > 1) await linkStoriesAmong(ids);
    const credits = track ? { credits: credited.filter(artist => artist.id !== artistId) } : {};
    // The album stays beside a song as context for the read; the song is what is asked about.
    // An album asked about on its own is researched under the title as sent, exactly as
    // `postArtistStoriesHandler` does: the API has no check for a record yet.
    const target = { track, album: body.album };
    if (then) {
      const both = await advanceSongThenArtist(artistId, target, {
        song: true,
        credits: async () => ids,
      });
      if (!both) return refuse(429, "Story research has reached today's limit");
      return storiesRequestResponse(
        request,
        artistId,
        { ...both, ...credits },
        both.state === "researching" ? 202 : 200,
        // The status URL names the song as confirmed, and the recording so the poll that
        // queues the artist's job can read its credit. An unconfirmed song leaves an artist
        // request to poll.
        track ? { ...target, isrc, song: isrc ? null : song, then } : {},
      );
    }
    const current = await readStoriesRequest(artistId, target);
    if (current.state !== "not_started")
      return storiesRequestResponse(
        request,
        artistId,
        { ...current, ...credits },
        current.state === "researching" ? 202 : 200,
        target,
      );
    // The day's research allowance only ever refuses a new run, never a read or a rejoin.
    if (await storyResearchLimitReached())
      return refuse(429, "Story research has reached today's limit");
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
      { ...current, state: "researching", jobId: job.jobId, ...credits },
      202,
      target,
    );
  } catch (e) {
    console.error("[stories] request error:", e);
    return refuse(500, "Couldn't start that");
  }
}
