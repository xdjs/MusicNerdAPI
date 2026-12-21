import { getArtistById } from "@/lib/artists/getArtistById";
import { recordingArtists } from "@/lib/recordings/recordingArtists";
import { songCreditsOf } from "@/lib/stories/songCreditsOf";
import type { StoryCredit } from "@/lib/stories/types";

/**
 * The Music Nerd artists credited on a song with this artist, first credit first, read from
 * the recording itself: by its ISRC (`recordingArtists`), else by its Spotify track
 * (`songCreditsOf`). Who shares a song is never taken from the caller, and a song this
 * artist is not on credits nobody.
 *
 * @param artistId - The artist the request is about.
 * @param song - The Spotify track ID, if sent.
 * @param isrc - The recording's ISRC, if sent.
 * @returns Every credited artist, this one included; none when the artist is not among them.
 */
export async function creditedOnSong(
  artistId: string,
  song: string | null,
  isrc: string | null,
): Promise<StoryCredit[]> {
  let credited: StoryCredit[] = [];
  try {
    if (isrc)
      credited = ((await recordingArtists(isrc))?.artists ?? []).map(({ id, name }) => ({
        id,
        name,
      }));
  } catch (e) {
    console.warn("[creditedOnSong] recording unavailable:", e);
  }
  if (song && !credited.length) {
    const artists = await Promise.all((await songCreditsOf(song)).map(id => getArtistById(id)));
    credited = artists.flatMap(a => (a?.name ? [{ id: a.id, name: a.name }] : []));
  }
  return credited.some(a => a.id === artistId) ? credited : [];
}
