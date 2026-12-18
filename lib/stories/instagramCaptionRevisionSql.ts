import { sql } from "drizzle-orm";

/**
 * A caption's revision: the SHA-256 of its exact stored text, which is also the digest a passage
 * cut from it carries. Any edit changes it.
 *
 * @param alias - The alias of the `artist_social_posts` row (a code constant, never input).
 */
export function instagramCaptionRevisionSql(alias: string) {
  return sql`encode(sha256(convert_to(${sql.raw(alias)}.caption,'UTF8')),'hex')`;
}
