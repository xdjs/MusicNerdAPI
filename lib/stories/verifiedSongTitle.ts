import { recordingIsArtists } from "@/lib/stories/recordingIsArtists";
import { songIsArtists } from "@/lib/stories/songIsArtists";

/**
 * The title a song may be researched under. Research is paid, so the song must be real, this
 * artist's, and titled as the caller says. The recording's own code is asked first: it needs
 * no Spotify track, and Spotify's word stays as the second opinion.
 *
 * @param artistId - The Music Nerd artist the research is for.
 * @param title - The title the caller gave.
 * @param song - The Spotify track ID, if sent.
 * @param isrc - The recording's ISRC, if sent.
 * @returns The service's own title for the song; null when neither confirms it.
 */
export async function verifiedSongTitle(
  artistId: string,
  title: string,
  song: string | null,
  isrc: string | null,
): Promise<string | null> {
  return (
    (isrc ? await recordingIsArtists(isrc, artistId, title) : null) ??
    (song ? await songIsArtists(song, artistId, title) : null)
  );
}
