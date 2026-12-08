import { sql } from "drizzle-orm";
import { normaliseArtistName } from "@/lib/artistLookups/normaliseArtistName";
import { MUSICNERD_WEB_URL } from "@/lib/const";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";

/**
 * Where a discovery story's Play button goes: the recommended artist's Music Nerd page when we
 * have them by exact name, else a Spotify search for the name (MNTV falls back to a name search
 * too).
 *
 * @param name - The recommended artist, as the story names them.
 * @returns The button's URL.
 */
export async function recommendationLink(name: string): Promise<string> {
  const normalised = normaliseArtistName(name);
  const compact = normalised.replace(/\s+/g, "");
  const found = rowsOf(
    await db.execute(
      sql`select id from artists where lcname in (${normalised}, ${compact}) order by id limit 1`,
    ),
  ) as { id: string }[];
  return found[0]
    ? `${MUSICNERD_WEB_URL}/artist/${found[0].id}`
    : `https://open.spotify.com/search/${encodeURIComponent(name)}`;
}
