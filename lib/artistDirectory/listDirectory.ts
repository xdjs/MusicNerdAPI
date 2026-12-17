import { asc, count } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { artists } from "@/lib/db/schema";

/**
 * One page of the artist directory, ordered by id so a page stays the same
 * window while artists are edited.
 *
 * @param limit - Artists per page.
 * @param offset - Artists to skip.
 * @returns How many artists there are, and the page; throws on a database error.
 */
export async function listDirectory(limit: number, offset: number) {
  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(artists),
    db
      .select({ id: artists.id, updatedAt: artists.updatedAt })
      .from(artists)
      .orderBy(asc(artists.id))
      .limit(limit)
      .offset(offset),
  ]);
  return {
    total,
    artists: rows.map(row => ({ id: row.id, updatedAt: new Date(row.updatedAt).toISOString() })),
  };
}
