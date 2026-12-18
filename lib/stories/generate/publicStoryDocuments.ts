import { ARTIST_WINDOW_CHARS } from "./const";
import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { publicStorySourceSql } from "../publicStorySourceSql";
import { savedStoryEvidenceSql } from "../savedStoryEvidenceSql";
import { storyPageSql } from "../storyPageSql";
import type { ArtistDocument } from "./types";

/** Apply the feed's public-source veto before a model sees a passage. A longer article or indexed PDF
 * may still have unused passages. Retain the URL gate for single-window sources. */
export async function publicStoryDocuments(artistId: string, documents: ArtistDocument[]) {
  const urls = [...new Set(documents.map(p => p.url))];
  if (!urls.length) return [];
  const multi = new Set(
    documents.filter(d => d.locator || d.text.length > ARTIST_WINDOW_CHARS).map(d => d.url),
  );
  const keys = sql.join(
    urls.map(url => sql`(${url}::text,${multi.has(url)}::boolean)`),
    sql`,`,
  );
  const rows = rowsOf(
    await db.execute(sql`
    with used as (
      select ${storyPageSql(sql`stories.source_url`)} as page from stories
      where artist_id=${artistId}::uuid and track_key is null and album_key is null
        and source_url is not null and ${savedStoryEvidenceSql()}
    )
    select stories.source_url from (
      select null::uuid as id,${artistId}::uuid as artist_id,link as source_url,can_reuse,now() as created_at
      from (values ${keys}) as candidate(link,can_reuse)
    ) stories
    where ${publicStorySourceSql()} and (can_reuse or not exists (
      select 1 from used where used.page=${storyPageSql(sql`stories.source_url`)}
    ))
  `),
  );
  const allowed = new Set(
    rows.flatMap(row => {
      const parsed = z.object({ source_url: z.string() }).safeParse(row);
      return parsed.success ? [parsed.data.source_url] : [];
    }),
  );
  return documents.filter(p => allowed.has(p.url));
}
