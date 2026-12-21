import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicStorySourceSql } from "@/lib/stories/publicStorySourceSql";
import { STORY_CREDITS_MAX } from "@/lib/stories/storyCreditsSchema";

const storyRow = z.object({
  id: z.uuid(),
  artist_id: z.uuid(),
  headline: z.string(),
  text: z.string(),
});
const artistRow = z.object({ id: z.uuid(), name: z.string().trim().min(1) });

/**
 * Whether a story names an artist: their whole name, spelled and capitalised as it is. A
 * link is permanent and shows the story as the second artist's, so this is stricter than
 * `namesArtist`: "the future of trap" never names Future, and "Princess Nokia" never
 * names Prince.
 */
function namesExactly(text: string, name: string): boolean {
  const escaped = name
    .trim()
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\s+/g, "\\s+");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "u").test(text);
}

/**
 * Links stories among artists credited on one song: a story one of them owns that names
 * another of them by their whole name, as it is capitalised, also becomes that artist's
 * (`story_artists`), so the
 * story of how they made something together shows for both without being told twice.
 * Artist-level stories only, and only between the artists given: a name is never matched
 * against the whole catalog. Adds links, never removes one, and is safe to repeat.
 *
 * @param artistIds - The credited artists, by Music Nerd ID.
 * @returns How many links were added.
 */
export async function linkStoriesAmong(artistIds: string[]): Promise<number> {
  const ids = [...new Set(artistIds)].slice(0, STORY_CREDITS_MAX + 1);
  if (ids.length < 2) return 0;
  const among = sql`array[${sql.join(
    ids.map(id => sql`${id}::uuid`),
    sql`, `,
  )}]`;
  const artists = rowsOf(
    await db.execute(sql`select id, name from artists where id = any(${among})`),
  ).flatMap(row => {
    const parsed = artistRow.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  if (artists.length < 2) return 0;
  const stories = rowsOf(
    await db.execute(sql`
      select id, artist_id, headline, text from stories
      where artist_id = any(${among}) and track_key is null and album_key is null
        and kind in ('artist', 'discovery') and ${publicStorySourceSql()}`),
  ).flatMap(row => {
    const parsed = storyRow.safeParse(row);
    return parsed.success ? [parsed.data] : [];
  });
  const links = stories.flatMap(story =>
    artists
      .filter(
        artist =>
          artist.id !== story.artist_id &&
          namesExactly(`${story.headline}\n${story.text}`, artist.name),
      )
      .map(artist => sql`(${story.id}::uuid, ${artist.id}::uuid)`),
  );
  if (!links.length) return 0;
  const added = rowsOf(
    await db.execute(sql`
      insert into story_artists (story_id, artist_id) values ${sql.join(links, sql`, `)}
      on conflict do nothing returning story_id`),
  );
  return added.length;
}
