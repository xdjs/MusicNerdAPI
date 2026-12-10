import { type SQL, sql } from "drizzle-orm";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";
import { titleKey } from "@/lib/stories/titleKey";
import type { StoryLevel, StoryTarget } from "@/lib/stories/types";

/** Where a target's stories live: the table, its rows, and the columns that place a new one. */
export interface StoryScope {
  level: StoryLevel;
  table: SQL;
  where: SQL;
  columns: SQL;
  values: SQL;
}

/**
 * The table and rows for a target's stories: one table per level (2026-12-10 R&D), album and
 * track stories keyed by the artist and the title's key.
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null.
 * @returns The scope.
 */
export function storyScopeOf(artistId: string, target: StoryTarget): StoryScope {
  const level = storyLevelOf(target);
  const artist = sql`artist_id = ${artistId}::uuid`;
  if (level === "track") {
    const key = titleKey(target.track ?? "");
    return {
      level,
      table: sql.raw("track_stories"),
      where: sql`${artist} and track_key = ${key}`,
      columns: sql.raw("artist_id, track_title, track_key, album_title"),
      values: sql`${artistId}::uuid, ${target.track}, ${key}, ${target.album}`,
    };
  }
  if (level === "album") {
    const key = titleKey(target.album ?? "");
    return {
      level,
      table: sql.raw("album_stories"),
      where: sql`${artist} and album_key = ${key}`,
      columns: sql.raw("artist_id, album_title, album_key"),
      values: sql`${artistId}::uuid, ${target.album}, ${key}`,
    };
  }
  return {
    level,
    table: sql.raw("artist_stories"),
    where: artist,
    columns: sql.raw("artist_id"),
    values: sql`${artistId}::uuid`,
  };
}
