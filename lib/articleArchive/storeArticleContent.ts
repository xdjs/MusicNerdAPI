import { sql } from "drizzle-orm";
import type { WriteDb } from "@/lib/db/db";
import type { ArchivedImage } from "./types";

/** Keep modest overlaps so queries can match a word or phrase spanning a long paragraph. */
function passages(text: string) {
  const items = [];
  for (let start = 0; start < text.length;) {
    let end = Math.min(text.length, start + 1500);
    if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
    const body = text.slice(start, end);
    if (body.trim()) items.push({ locator: `char ${start + 1}`, body });
    if (end === text.length) break;
    start = end - 160;
    if (/[\uDC00-\uDFFF]/.test(text[start])) start--;
  }
  return items;
}

/** Called in the transaction that owns the lease and wrote this immutable edition. */
export async function storeArticleContent(
  tx: Pick<WriteDb, "execute">,
  id: string,
  body: string,
  images: ArchivedImage[],
) {
  await tx.execute(sql`insert into mn_private.article_passages(edition_id,ordinal,locator,body)
 select ${id}::uuid,n-1,item->>'locator',item->>'body'
 from jsonb_array_elements(${JSON.stringify(passages(body))}::jsonb) with ordinality as x(item,n)`);
  for (const [i, image] of images.entries()) {
    const data = image.status === "saved" ? image : null;
    await tx.execute(sql`
   insert into mn_private.article_images(edition_id,ordinal,url,final_url,caption,credit,status,mime,digest,content)
   values(${id}::uuid,${i},${image.url},${image.finalUrl},${image.caption},${image.credit},${image.status},
     ${data?.mime ?? null},${data?.digest ?? null},decode(${data?.content.toString("base64") ?? null}::text,'base64'))`);
  }
}
