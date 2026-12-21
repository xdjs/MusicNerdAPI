import { recordingArtists } from "@/lib/recordings/recordingArtists";
import { songTitleBase } from "@/lib/stories/songTitleBase";
import { songTitleSaid } from "@/lib/stories/songTitleSaid";

/**
 * Whether a recording a caller wants researched is real, is this artist's, and has the
 * title they gave, by its ISRC (`recordingArtists`): the same guard as `songIsArtists`,
 * with no Spotify track needed, so a listener on Apple Music is never held up by Spotify.
 *
 * @param isrc - The recording's ISRC.
 * @param artistId - The Music Nerd artist the research is for.
 * @param title - The title the caller gave.
 * @returns The service's own title for the recording, without its decorations, when all
 *   three hold; null on any doubt or failure.
 */
export async function recordingIsArtists(
  isrc: string,
  artistId: string,
  title: string,
): Promise<string | null> {
  if (!songTitleSaid(title)) return null;
  try {
    const recording = await recordingArtists(isrc);
    if (!recording || songTitleSaid(recording.title) !== songTitleSaid(title)) return null;
    return recording.artists.some(a => a.id === artistId) ? songTitleBase(recording.title) : null;
  } catch (e) {
    console.warn("[recordingIsArtists] unavailable:", e);
    return null;
  }
}
