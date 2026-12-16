import { sql } from "drizzle-orm";
import { normaliseArtistName } from "@/lib/artistLookups/normaliseArtistName";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";

/** An artist found by name: enough to link to them and show their photo. */
export type NamedArtist = { id: string; customImage: string | null; spotify: string | null };

/**
 * The artist we have under exactly this name (spaces or not), for a discovery story's pick.
 *
 * @param name - The name as the story gives it.
 * @returns The artist, or null.
 */
export async function findArtistByName(name: string): Promise<NamedArtist | null> {
  const normalised = normaliseArtistName(name);
  const compact = normalised.replace(/\s+/g, "");
  const found = rowsOf(
    await db.execute(
      sql`select id, custom_image as "customImage", spotify from artists where lcname in (${normalised}, ${compact}) order by id limit 1`,
    ),
  ) as NamedArtist[];
  return found[0] ?? null;
}
