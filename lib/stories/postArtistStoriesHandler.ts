import { NextResponse } from "next/server";
import { getArtistById } from "@/lib/artists/getArtistById";
import { validateSignedInArtistRequest } from "@/lib/auth/validateSignedInArtistRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { queueStoriesGenerate } from "@/lib/stories/queueStoriesGenerate";
import { readStoryTargetBody } from "@/lib/stories/readStoryTargetBody";
import { songAlreadyResearched } from "@/lib/stories/songAlreadyResearched";
import { songCreditsOf } from "@/lib/stories/songCreditsOf";
import { recordingCreditsOf } from "@/lib/stories/recordingCreditsOf";
import { recordingIsArtists } from "@/lib/stories/recordingIsArtists";
import { songIsArtists } from "@/lib/stories/songIsArtists";
import { storiesFinishedRecently } from "@/lib/stories/storiesFinishedRecently";
import { storiesResponse } from "@/lib/stories/storiesResponse";
import { storyResearchLimitReached } from "@/lib/stories/storyResearchLimitReached";

/**
 * `POST /api/artist/{id}/stories`: any signed-in user queues new stories, so
 * partners like Sleeve Note can add stories (Sweetman, 2026-12-10). The
 * caller is logged with the job. An optional `{ track, album }` body makes that track's or
 * album's stories instead of the artist's. An optional `song` is the Spotify track being
 * played: the API reads who else is credited on it (`songCreditsOf`), so a new story that
 * names one of them is linked to both. Who shares a song is never taken from the caller.
 * Every answer carries the saved stories for the caller's title, so a client polls this one
 * call until `generating` is false (xdjs/MusicNerdWeb#1786).
 *
 * @param request - The request, carrying `Authorization: Bearer <Privy access token>`.
 * @param id - The artist id from the path.
 * @returns 202 with the stories and the job, 200 with the stories when no research starts,
 *   or 400 / 401 / 404 / 500.
 */
export async function postArtistStoriesHandler(
  request: Request,
  id: string,
): Promise<NextResponse> {
  const headers = getCorsHeaders();
  try {
    const validated = await validateSignedInArtistRequest(request, id);
    if (validated instanceof NextResponse) return validated;
    const body = await readStoryTargetBody(request);
    if (!body)
      return NextResponse.json(
        {
          status: "error",
          error:
            "track and album must be strings of at most 200 characters; song a Spotify track ID; isrc a recording code",
        },
        { status: 400, headers },
      );
    if (!(await getArtistById(validated.artistId)))
      return NextResponse.json(
        { status: "error", error: "Artist not found" },
        { status: 404, headers },
      );
    const { song, isrc, aboutSong, ...target } = body;
    // The day's research allowance, across every caller: used up, the saved stories still answer.
    if (await storyResearchLimitReached()) return storiesResponse(validated.artistId, target);
    let about = target;
    if (aboutSong && target.track && (song || isrc)) {
      // Research is paid: the song must be real, this artist's, and titled as the caller says.
      // The recording's own code is asked first: it needs no Spotify track, and Spotify's
      // word stays as the second opinion.
      const title =
        (isrc ? await recordingIsArtists(isrc, validated.artistId, target.track) : null) ??
        (song ? await songIsArtists(song, validated.artistId, target.track) : null);
      if (!title)
        return NextResponse.json(
          { status: "error", error: "song must be a track by this artist with this title" },
          { status: 400, headers },
        );
      // From here on the title is the service's own, never the caller's spelling, and no album
      // the caller named rides along: a song's stories belong to the song alone.
      about = { track: title, album: null };
      // A song is researched once: one with nothing written about it is not searched again.
      if (await songAlreadyResearched(validated.artistId, title))
        return storiesResponse(validated.artistId, target);
    }
    if (await storiesFinishedRecently(validated.artistId, about))
      return storiesResponse(validated.artistId, target);
    // A song job is about the song alone; an artist job may carry the song's other artists.
    let credited: string[] = [];
    if (!aboutSong && isrc) credited = await recordingCreditsOf(isrc);
    if (!aboutSong && song && !credited.length) credited = await songCreditsOf(song);
    // Only a song this artist is on can add its other artists to their job.
    const credits = credited.includes(validated.artistId) ? credited : [];
    const job = await queueStoriesGenerate(validated.artistId, about, credits, aboutSong);
    console.info("[stories] generate", { ...validated, ...job });
    return storiesResponse(validated.artistId, target, job);
  } catch (e) {
    console.error("[stories] generate error:", e);
    return NextResponse.json(
      { status: "error", error: "Couldn't start that" },
      { status: 500, headers },
    );
  }
}
