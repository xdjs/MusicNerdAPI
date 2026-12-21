import { NextResponse } from "next/server";
import { authenticateRequest } from "@/lib/auth/authenticateRequest";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";
import { artistsByPlatformIds } from "@/lib/recordings/artistsByPlatformIds";
import { APPLE_ID, ISRC, RECORDING_ARTISTS_MAX } from "@/lib/recordings/const";
import { recordingArtists } from "@/lib/recordings/recordingArtists";
import { saveAppleLink } from "@/lib/recordings/saveAppleLink";

/**
 * `GET /api/recordings/{isrc}/artists`: the Music Nerd artists on a recording a player is
 * playing, first credit first, so a listener on any music service reaches the same
 * profiles. `apple` lists the song's Apple Music artist IDs: when Music Nerd already links
 * every one of them, they are the answer and nothing outside is asked. Otherwise the
 * recording's ISRC leads there through Deezer or Spotify (`recordingArtists`), and with
 * `song` and `storefront` the Apple Music link is saved for next time when it is certain
 * (`saveAppleLink`). Any signed-in user.
 *
 * @param request - The request, signed in.
 * @param isrc - The recording's ISRC, from the path.
 * @returns 200 `{ status: "ok", artists, via }` (`artists` empty when nobody is known), or
 *   400 / 401 / 503.
 */
export async function getRecordingArtistsHandler(
  request: Request,
  isrc: string,
): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const auth = await authenticateRequest(request);
  if (auth instanceof NextResponse) return auth;
  const query = new URL(request.url).searchParams;
  const apple = (query.get("apple") ?? "").split(",").filter(Boolean);
  const song = query.get("song");
  const storefront = query.get("storefront");
  if (
    !ISRC.test(isrc) ||
    apple.length > RECORDING_ARTISTS_MAX ||
    apple.some(id => !APPLE_ID.test(id)) ||
    (song !== null && !APPLE_ID.test(song)) ||
    (storefront !== null && !/^[a-z]{2}$/.test(storefront))
  )
    return NextResponse.json(
      { status: "error", error: "isrc, apple, song or storefront is not valid" },
      { status: 400, headers },
    );
  try {
    const linked = await artistsByPlatformIds("apple_music", apple);
    if (apple.length && apple.every(id => linked.has(id)))
      return NextResponse.json(
        { status: "ok", artists: apple.flatMap(id => linked.get(id) ?? []), via: "apple_music" },
        { status: 200, headers },
      );
    const recording = await recordingArtists(isrc);
    if (!recording)
      return NextResponse.json({ status: "ok", artists: [], via: null }, { status: 200, headers });
    if (apple.length === 1 && song && storefront)
      await saveAppleLink(recording, isrc, { song, artist: apple[0], storefront });
    return NextResponse.json(
      { status: "ok", artists: recording.artists, via: recording.via },
      { status: 200, headers },
    );
  } catch (e) {
    console.error("[recordings] artists error:", e);
    return NextResponse.json(
      { status: "error", error: "Recording lookup unavailable" },
      { status: 503, headers },
    );
  }
}
