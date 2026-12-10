import {
  CURIOUS_ALBUM_FOCUS,
  CURIOUS_ARTIST_FOCUS,
  CURIOUS_TRACK_FOCUS,
} from "@/lib/stories/generate/curiousVoice";
import type { StoryTarget } from "@/lib/stories/types";

/**
 * What the "artist" stories are about: the artist, or a track (its album as context) or album.
 *
 * @param artistName - The artist.
 * @param target - The track and album, if the stories are about one.
 * @returns The subject, as the prompt names it, and the focus for its stories.
 */
export function buildStoryFocus(
  artistName: string,
  target: StoryTarget | undefined,
): { subject: string; focus: string } {
  if (target?.track) {
    const album = target.album ? `, from the album "${target.album}"` : "";
    return {
      subject: `the track "${target.track}" by ${artistName}${album}`,
      focus: CURIOUS_TRACK_FOCUS,
    };
  }
  if (target?.album)
    return { subject: `the album "${target.album}" by ${artistName}`, focus: CURIOUS_ALBUM_FOCUS };
  return { subject: artistName, focus: CURIOUS_ARTIST_FOCUS };
}
