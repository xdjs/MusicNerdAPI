import { type SQL, sql } from "drizzle-orm";
import { storyLevelOf } from "@/lib/stories/storyLevelOf";
import { songTitleBase } from "@/lib/stories/songTitleBase";
import { songTitleSaid } from "@/lib/stories/songTitleSaid";
import { songTitleSaidSql } from "@/lib/stories/songTitleSaidSql";
import { titleKey } from "@/lib/stories/titleKey";
import type { StoryLevel, StoryTarget } from "@/lib/stories/types";

/** A target's stories in the `stories` table: its rows, and the columns that place a new one. */
export interface StoryScope {
  level: StoryLevel;
  /** The rows saved under this artist: what a save adds to and compares against. */
  where: SQL;
  /** What a listener reads: those rows, and at the artist level any story linked to the artist. */
  visible: SQL;
  columns: SQL;
  values: SQL;
}

/**
 * The rows of the one `stories` table (Sweetman, 2026-12-10) that are a target's stories: a
 * track's by its key, an album's by its key with no track, the artist's with neither. A track
 * story keeps its album as context. An artist's stories also include those another artist
 * owns that are linked to them (`story_artists`, Pete, 2026-12-21).
 *
 * @param artistId - The artist.
 * @param target - The track and album, either null.
 * @returns The scope.
 */
export function storyScopeOf(artistId: string, target: StoryTarget): StoryScope {
  const level = storyLevelOf(target);
  const trackKey = target.track ? titleKey(target.track) : null;
  const albumKey = target.album ? titleKey(target.album) : null;
  const baseKey = target.track ? titleKey(songTitleBase(target.track)) : null;
  const said = target.track ? songTitleSaid(target.track) : "";
  const artist = sql`artist_id = ${artistId}::uuid`;
  const where =
    level === "track"
      ? sql`${artist} and track_key = ${trackKey}`
      : level === "album"
        ? sql`${artist} and track_key is null and album_key = ${albumKey}`
        : sql`${artist} and track_key is null and album_key is null`;
  const linked = sql`exists (select 1 from story_artists also
    where also.story_id = stories.id and also.artist_id = ${artistId}::uuid)`;
  return {
    level,
    where,
    visible:
      level === "artist"
        ? sql`(${artist} or ${linked}) and track_key is null and album_key is null`
        : level === "track" && said
          ? // A song's stories are saved under one service's spelling of its title. Another
            // service's ("(feat. X)", "- Single", "and" for "&") reads them too: the stored
            // title is compared as a listener would say it, as the song check compares it.
            sql`${artist} and track_key is not null
              and (track_key in (${trackKey}, ${baseKey}) or ${songTitleSaidSql("track_title")} = ${said})`
          : where,
    columns: sql.raw("artist_id, track_title, track_key, album_title, album_key"),
    values: sql`${artistId}::uuid, ${target.track}, ${trackKey}, ${target.album}, ${albumKey}`,
  };
}
