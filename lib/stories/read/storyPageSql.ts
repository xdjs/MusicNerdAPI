import { type SQL, sql } from "drizzle-orm";

/** Comparison only. Keep path case and content parameters. Never rewrite the public citation. */
export function storyPageSql(url: SQL) {
  return sql`(select lower(split_part(page,'/',1)) || substr(page, length(split_part(page,'/',1))+1)
    || coalesce((select '?'||string_agg(pair,'&' order by pair)
      from unnest(string_to_array(params,'&')) pairs(pair)
      where pair<>'' and split_part(pair,'=',1) !~* '^(utm_.+|gclid|fbclid)$'),'')
   from (select regexp_replace(regexp_replace(split_part(link,'?',1),'^https?://(www[.])?','','i'),'/+$','') as page,
    substring(link from '[?](.*)$') as params
    from (select split_part(btrim(${url}),'#',1) as link) uri) parts)`;
}
