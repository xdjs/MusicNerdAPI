import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { getArtistOperationOwnership } from "@/lib/ownership/getArtistOperationOwnership";
import { lockScopedArtistWrite } from "@/lib/ownership/lockScopedArtistWrite";
import { handleBelongsToAnotherArtist } from "@/lib/identity/handleBelongsToAnotherArtist";
import { contradictsScrapedPosts } from "@/lib/identity/contradictsScrapedPosts";
import { pressAccountReviewCandidates } from "@/lib/vault/pressAccountReviewCandidates";
import { outOfBudget } from "@/lib/vault/outOfBudget";
import type { SearchRun } from "@/lib/vault/types";

/** Retain catalog-corroborated outbound leads as private link suggestions, never public writes. */
export async function queuePressAccountReview(run: SearchRun, urls: string[]): Promise<void> {
  if (!getArtistOperationOwnership(run.artistId)) return;
  const seen = (run.pressAccountLeads ??= new Set());
  for (const { site, id, url } of pressAccountReviewCandidates(urls, run.artist)) {
    if (seen.size >= 3 || outOfBudget(run, "account suggestion")) return;
    if (seen.has(url)) continue;
    if (await handleBelongsToAnotherArtist(run.artistId, site, id)) continue;
    if (await contradictsScrapedPosts(run.artistId, site, id)) continue;
    if (outOfBudget(run, "account suggestion write")) return;
    await db.transaction(async tx => {
      await lockScopedArtistWrite(tx, run.artistId);
      // Lock also protects the empty-column check and dedupes across retries.
      await tx.execute(sql`
        insert into ugcresearch (artist_id, name, site_name, site_username, ugc_url, origin, accepted)
        select a.id, a.name, ${site}, ${id}, ${url}, 'research', false
        from artists a where a.id = ${run.artistId}::uuid
          and (a.spotify is not distinct from ${run.artist.spotify ?? null} and a.deezer is not distinct from ${run.artist.deezer ?? null})
          and nullif(trim(to_jsonb(a)->>(${site}::text)), '') is null
          and not exists (select 1 from ugcresearch u where u.artist_id = a.id
            and u.site_name = ${site} and lower(u.site_username) = ${id})
      `);
    });
    seen.add(url);
  }
}
