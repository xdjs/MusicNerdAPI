import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db/db";
import { articleAccess } from "./articleAccess";
import { storeArticleContent } from "./storeArticleContent";
import type { ArticleClaim, Article, Proof, ArchivedImage } from "./types";

/** Do not publish just the body or a partial index. A previously seen digest can
 * become current again without copying that revision or its photos twice. */
export async function saveArticle(
  job: ArticleClaim,
  page: Article,
  proof: Proof,
  photos: ArchivedImage[],
) {
  const { artistId, id, url, lease } = job;
  const images = photos.map(p => (p.status === "saved" ? { ...p, content: undefined } : p));
  const digest = createHash("sha256")
    .update(JSON.stringify([{ ...page, images, legacyDigest: undefined }, proof]))
    .digest("hex");
  return db.transaction(async tx => {
    const locked = await tx.execute(sql`select id from mn_private.article_queue
   where id=${id}::uuid and artist_id=${artistId}::uuid and url=${url}
     and status='running' and lease=${lease}::uuid and due_at>now() for update`);
    if (!locked.length) return false;
    const current = await articleAccess(tx, artistId, url, page.finalUrl);
    if (!current || current.id !== proof.vaultId || current.hash !== proof.vaultHash) return false;
    const [row] = await tx.execute<{ id: string }>(sql`insert into mn_private.article_editions
  (queue_id,digest,final_url,title,byline,published_at,body,subjects,proof,vault_id,vault_hash)
  values (${id}::uuid,${digest},${page.finalUrl},${page.title},${page.byline},${page.publishedAt},
  ${page.body},${JSON.stringify(proof.subjects)}::jsonb,${proof.proof},${proof.vaultId}::uuid,${proof.vaultHash})
  on conflict(queue_id,digest) do nothing returning id`);
    if (row) await storeArticleContent(tx, row.id, page.body, photos);
    await tx.execute(sql`update mn_private.article_queue
  set status='ready',lease=null,updated_at=now(),current_digest=${digest} where id=${id}::uuid`);
    return true;
  });
}
