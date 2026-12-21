import { artistStoriesOwed } from "@/lib/stories/artistStoriesOwed";
import { recordingIsArtists } from "@/lib/stories/recordingIsArtists";
import { songAlreadyResearched } from "@/lib/stories/songAlreadyResearched";
import { songIsArtists } from "@/lib/stories/songIsArtists";
import { storiesFinishedRecently } from "@/lib/stories/storiesFinishedRecently";
import type { StoryTarget } from "@/lib/stories/types";

/** What a request about a song should research next, or why nothing. */
export type SongRequestTarget =
  | { about: StoryTarget; forSong: boolean }
  /** The song is not a track by this artist with this title, and no artist was asked for. */
  | "unconfirmed"
  /** Nothing to start: the saved stories are the answer. */
  | "settled";

/**
 * What a stories request about a song researches. Research is paid, so the song must be
 * real, this artist's, and titled as the caller says: the recording's own code is asked
 * first, since it needs no Spotify track, and Spotify's word is the second opinion. A song
 * is researched once, and one that just finished is not started again. With `then:
 * "artist"` (Pete, 2026-12-21), a song with nothing more to research gives way to the
 * artist, while the artist has no stories of their own.
 *
 * @param artistId - The artist.
 * @param request - The request's song and option.
 * @param request.track - The title the caller gave.
 * @param request.song - Its Spotify track ID, if sent.
 * @param request.isrc - Its recording code, if sent.
 * @param request.thenArtist - Whether the artist follows a song with nothing more to give.
 * @returns The song under the service's own title, the artist, or why nothing is started.
 */
export async function songRequestTarget(
  artistId: string,
  request: { track: string; song: string | null; isrc: string | null; thenArtist: boolean },
): Promise<SongRequestTarget> {
  const { track, song, isrc, thenArtist } = request;
  const title =
    (isrc ? await recordingIsArtists(isrc, artistId, track) : null) ??
    (song ? await songIsArtists(song, artistId, track) : null);
  // The title is the service's own from here, never the caller's spelling, and no album the
  // caller named rides along: a song's stories belong to the song alone.
  const about = title ? { track: title, album: null } : null;
  if (
    about &&
    !(await songAlreadyResearched(artistId, about.track)) &&
    !(await storiesFinishedRecently(artistId, about))
  )
    return { about, forSong: true };
  if (thenArtist && (await artistStoriesOwed(artistId)))
    return { about: { track: null, album: null }, forSong: false };
  return title || thenArtist ? "settled" : "unconfirmed";
}
