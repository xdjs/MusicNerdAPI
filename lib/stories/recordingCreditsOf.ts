import { recordingArtists } from "@/lib/recordings/recordingArtists";

/**
 * The Music Nerd artists credited on a recording, by its ISRC, first credit first: what
 * `songCreditsOf` reads from a Spotify track, with no Spotify track needed.
 *
 * @param isrc - The recording's ISRC.
 * @returns Their artist IDs; none when the recording can't be read.
 */
export async function recordingCreditsOf(isrc: string): Promise<string[]> {
  try {
    return (await recordingArtists(isrc))?.artists.map(a => a.id) ?? [];
  } catch (e) {
    console.warn("[recordingCreditsOf] unavailable:", e);
    return [];
  }
}
