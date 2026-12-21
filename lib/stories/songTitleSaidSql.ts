import { type SQL, sql } from "drizzle-orm";

/**
 * `songTitleSaid`, computed by the database for a stored title: a song's title as a
 * listener would say it. Music Nerd has no catalog, so a title is a song's identity, and
 * each service spells one song's title a little differently ("Peaches & Cream", "Peaches
 * and Cream"). Reading stories compares this to `songTitleSaid` of the title asked for, so
 * the check that lets a song be researched and the read that shows its stories agree.
 * Keep the two in step: decorations dropped, "&" and "+" read as "and", case and
 * punctuation ignored.
 *
 * @param column - The stored title column (a code constant, never input).
 * @returns The SQL expression.
 */
export function songTitleSaidSql(column: string): SQL {
  const title = sql.raw(column);
  return sql`btrim(regexp_replace(
    regexp_replace(
      lower(normalize((regexp_split_to_array(${title}, '\\s+[(\\[]|\\s+-\\s+'))[1], NFKC)),
      '&|\\+', ' and ', 'g'),
    '[^[:alnum:]]+', ' ', 'g'))`;
}
