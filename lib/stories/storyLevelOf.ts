import type { StoryLevel, StoryTarget } from "@/lib/stories/types";

/**
 * Which stories a target asks for: the track's when it names a track (the album is context),
 * else the album's, else the artist's.
 *
 * @param target - The track and album, either null.
 * @returns The level.
 */
export function storyLevelOf({ track, album }: StoryTarget): StoryLevel {
  if (track) return "track";
  return album ? "album" : "artist";
}
