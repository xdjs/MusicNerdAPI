import { sql } from "drizzle-orm";
import { publicVaultSourceSql } from "@/lib/sourcePublication/publicVaultSourceSql";
import { vaultSourceRevisionSql } from "@/lib/sourcePublication/vaultSourceRevisionSql";
import { publicStorySourceSql } from "../publicStorySourceSql";
import { currentInstagramPassageSql } from "./currentInstagramPassageSql";
import type { PassageOrigin } from "./types";

/** A source can be withdrawn between slices or while a photo is copied. Require
 * current public eligibility and the same URL and revision at publication. */
export function currentPassageSql(artistId: string, url: string, origin: PassageOrigin) {
  const { vault, instagram } = origin;
  const current = instagram
    ? currentInstagramPassageSql(artistId, url, instagram)
    : vault
      ? sql`exists(
    select 1 from artist_vault_sources v
      where v.artist_id=${artistId}::uuid and v.id=${vault.sourceId}::uuid and v.url=${url}
        and ${publicVaultSourceSql()} and ${vaultSourceRevisionSql()}=${vault.revision}
  )`
      : sql`true`;
  return sql`exists(
    select 1 from (select null::uuid as id, ${artistId}::uuid as artist_id, ${url}::text as source_url, now() as created_at) stories
    where ${current} and ${publicStorySourceSql()}
  )`;
}
