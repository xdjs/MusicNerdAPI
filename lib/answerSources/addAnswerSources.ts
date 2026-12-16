import { sql } from "drizzle-orm";
import type { getStoredPublicLatestCards } from "@/lib/artistLatest/getStoredPublicLatestCards";
import { db } from "@/lib/db/db";
import { findAnswerSourceUrls } from "./findAnswerSourceUrls";

type Card = { id: string; kind: string; sourceUrl: string | null; imageUrl: string | null } & Pick<
  Awaited<ReturnType<typeof getStoredPublicLatestCards>>[number],
  "imageCaption"
> & { imageDimensions?: { width: number; height: number } };

/**
 * Point each published answer's card at the page or post its question came
 * from, with that post's image when it is also in Latest. Latest is still
 * returned when the sources can't be read.
 *
 * @param artist - The artist.
 * @param items - The artist's Latest cards.
 * @returns The cards, in the same order.
 */
export async function addAnswerSources<T extends Card>(
  artist: Parameters<typeof findAnswerSourceUrls>[0],
  items: T[],
): Promise<T[]> {
  const ids = items.filter(i => i.kind === "interview").map(i => i.id.replace("interview:", ""));
  if (!ids.length) return items;
  try {
    const rows = await db.execute<{ id: string; question_key: string }>(sql`
      select id, question_key from artist_interview_answers where artist_id=${artist.id}::uuid
        and id::text in (${sql.join(
          ids.map(id => sql`${id}`),
          sql`, `,
        )})`);
    const keys = new Map([...rows].map(r => [`interview:${r.id}`, r.question_key]));
    const urls = await findAnswerSourceUrls(artist, [...keys.values()]);
    return items.map(item => {
      const sourceUrl = urls.get(keys.get(item.id) ?? "");
      if (!sourceUrl) return item;
      const post = items.find(i => i.kind === "instagram" && i.sourceUrl === sourceUrl);
      if (!post) return { ...item, sourceUrl };
      const { imageUrl, imageDimensions } = post;
      return {
        ...item,
        sourceUrl,
        imageUrl,
        imageCaption: "The post behind this answer",
        ...(imageDimensions ? { imageDimensions } : {}),
      };
    });
  } catch (error) {
    console.error("[latest/answers]", error instanceof Error ? error.message : "unknown");
    return items;
  }
}
