import { sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db/db";
import { rowsOf } from "@/lib/db/rowsOf";
import { instagramCaptionRevisionSql } from "../instagramCaptionRevisionSql";
import { ownInstagramCaptionSql } from "../ownInstagramCaptionSql";
import { instagramOriginSchema } from "./schemas";
import type { ArtistDocument } from "./types";

const post = z.object({ url: z.string(), text: z.string(), instagram: instagramOriginSchema });

/** Captions of the artist's own public Instagram posts, by artist ID and the profile's current
 * handle, never by name. Only the caption is read: no comments, tags, mentions or other payload
 * fields. No photo either, since Instagram's media links expire. */
export async function artistInstagramSources(artistId: string): Promise<ArtistDocument[]> {
  const rows = rowsOf(
    await db.execute(sql`
    select p.url,p.caption as text,jsonb_build_object(
      'postId',p.platform_post_id,
      'handle',lower(trim(p.owner_username)),
      'postedAt',to_char(p.posted_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
      'revision',${instagramCaptionRevisionSql("p")}) as instagram
    from artist_social_posts p join artists a on a.id=p.artist_id
    where p.artist_id=${artistId}::uuid and ${ownInstagramCaptionSql({ post: "p", artist: "a" })}
    order by p.posted_at desc,p.platform_post_id
  `),
  );
  return rows.flatMap(row => {
    const parsed = post.safeParse(row);
    if (!parsed.success) return [];
    const { url, text, instagram } = parsed.data;
    return [{ url, title: `@${instagram.handle} on Instagram`, image: null, text, instagram }];
  });
}
