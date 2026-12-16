import { sql } from "drizzle-orm";

/**
 * Every artist's connected Latest accounts, one row per artist and provider.
 * The patterns match `latestProviderAccount`, so an unusable ID is never listed.
 *
 * @returns A subquery with `artist_id`, `provider` and `account_id`.
 */
export function connectedLatestAccountsSql() {
  return sql`(select a.id as artist_id, v.provider, v.account_id from artists a
    cross join lateral (values
      ('spotify', substring(btrim(a.spotify) from '^([a-zA-Z0-9]{22})$')),
      ('deezer', substring(btrim(a.deezer) from '^([1-9][0-9]*)$')),
      ('inprocess', lower(substring(btrim(a.inprocess) from
        '^(?:https?://(?:www[.])?inprocess[.]world/)?(0x[a-fA-F0-9]{40})/?(?:[?#].*)?$')))
    ) v(provider, account_id) where v.account_id is not null)`;
}
