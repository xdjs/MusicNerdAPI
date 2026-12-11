import { type SQL, sql } from "drizzle-orm";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";
import { titleKey } from "@/lib/stories/titleKey";
import type { StoryLevel, StoryTarget } from "@/lib/stories/types";

/** A target's stories in the `stories` table: its rows, and the columns that place a new one. */
export interface StoryScope {
  level: StoryLevel;
  where: SQL;
  columns: SQL;
  values: SQL;
}

/**
 * The rows of the one `stories` table (Sweetman, 2026-12-10) that are a target's stories: a
 * track's by its key, an album's by its key with no track, the artist's with neither. A track
 * story keeps its album as context.
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null.
 * @returns The scope.
 */
export function storyScopeOf(artistId: string, target: StoryTarget): StoryScope {
  const level = storyLevelOf(target);
  const trackKey = target.track ? titleKey(target.track) : null;
  const albumKey = target.album ? titleKey(target.album) : null;
  const artist = sql`artist_id = ${artistId}::uuid`;
  const where =
    level === "track"
      ? sql`${artist} and track_key = ${trackKey}`
      : level === "album"
        ? sql`${artist} and track_key is null and album_key = ${albumKey}`
        : sql`${artist} and track_key is null and album_key is null`;
  return {
    level,
    where,
    columns: sql.raw("artist_id, track_title, track_key, album_title, album_key"),
    values: sql`${artistId}::uuid, ${target.track}, ${trackKey}, ${target.album}, ${albumKey}`,
  };
}
