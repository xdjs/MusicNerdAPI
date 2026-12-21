import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import type { RecordingArtist } from "@/lib/recordings/types";

const row = z.object({
  pid: z.string(),
  id: z.uuid(),
  name: z.string().min(1),
  spotify: z.string().nullable(),
  deezer: z.string().nullable(),
});

/**
 * The Music Nerd artists that hold some IDs on one music service: through the artist's own
 * Spotify or Deezer field, or a saved link (`artist_id_mappings`). An ID that two artists
 * hold names neither: an artist is never guessed.
 *
 * @param platform - The service the IDs are from.
 * @param ids - The artists' IDs on it.
 * @returns The artist for each ID Music Nerd knows, by that ID.
 */
export async function artistsByPlatformIds(
  platform: "deezer" | "spotify" | "apple_music",
  ids: string[],
): Promise<Map<string, RecordingArtist>> {
  if (!ids.length) return new Map();
  const own =
    platform === "deezer"
      ? sql`a.deezer = k.pid`
      : platform === "spotify"
        ? sql`a.spotify = k.pid`
        : sql`false`;
  const rows = rowsOf(
    await db.execute(sql`
      select k.pid, a.id, a.name, a.spotify, a.deezer
      from unnest(array[${sql.join(
        ids.map(id => sql`${id}`),
        sql`, `,
      )}]::text[]) as k(pid)
      join artists a on ${own} or exists (
        select 1 from artist_id_mappings m
        where m.artist_id = a.id and m.platform = ${platform} and m.platform_id = k.pid)`),
  ).flatMap(r => {
    const parsed = row.safeParse(r);
    return parsed.success ? [parsed.data] : [];
  });
  const found = new Map<string, RecordingArtist>();
  const contested = new Set<string>();
  for (const { pid, ...artist } of rows) {
    if (found.has(pid) && found.get(pid)?.id !== artist.id) contested.add(pid);
    found.set(pid, artist);
  }
  for (const pid of contested) found.delete(pid);
  return found;
}
