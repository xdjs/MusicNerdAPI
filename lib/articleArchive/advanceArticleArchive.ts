import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { getArtistById } from "@/lib/artists/getArtistById";
import { withTimeout } from "@/lib/async/withTimeout";
import { claimArticle } from "./claimArticle";
import { articleAccess } from "./articleAccess";
import { archiveUrl } from "./archiveUrl";
import { archiveImages } from "./archiveImages";
import { fetchArticle } from "./fetchArticle";
import { confirmArticle } from "./confirmArticle";
import { saveArticle } from "./saveArticle";
import type { ArticleClaim, Unavailable } from "./types";

async function finish(job: ArticleClaim, status: Unavailable) {
  await db.execute(sql`update mn_private.article_queue set
 status=case when ${status}::text='unavailable' and attempts<3 then 'pending' else ${status}::text end,
 due_at=now()+interval '10 minutes',lease=null,updated_at=now(),
 current_digest=case when ${status}::text='unavailable' and attempts<3 then current_digest end
 where id=${job.id}::uuid and status='running' and lease=${job.lease}::uuid`);
}

/** Only consume otherwise idle time on an authenticated research tick. */
export async function advanceArticleArchive(deadline: number) {
  if (deadline - Date.now() < 40000) return;
  let job: ArticleClaim | null = null;
  try {
    job = await claimArticle();
    if (!job) return;
    const { artistId, url, requested } = job;
    if (!archiveUrl(url) || !(await articleAccess(db, artistId, url)))
      return await finish(job, "blocked");
    const artist = await getArtistById(artistId);
    if (!artist?.name) return await finish(job, "unresolved");
    const page = await fetchArticle(url, Math.min(9000, deadline - Date.now() - 30000));
    if (page.status !== "ready") return await finish(job, page.status);
    const remaining = deadline - Date.now() - 8000;
    if (remaining < 21000) return await finish(job, "unavailable");
    const proof = await withTimeout(
      confirmArticle({ ...artist, name: artist.name }, url, requested, page),
      remaining,
      "archive deadline",
    );
    if (!proof) return await finish(job, "unresolved");
    const photos = await archiveImages(page, artist.name, proof.subjects, deadline - 7000);
    if (!(await saveArticle(job, page, proof, photos))) await finish(job, "blocked");
  } catch {
    console.warn("[archive] Could not process an article");
    if (job) await finish(job, "unavailable").catch(() => undefined);
  }
}
