import { sql } from "drizzle-orm";
import { instagramCaptionRevisionSql } from "../instagramCaptionRevisionSql";
import { ownInstagramCaptionSql } from "../ownInstagramCaptionSql";
import type { PassageOrigin } from "./types";

/** A caption passage is current only while the same post, at the same link and date, is still
 * the artist's own public post under the same handle with the same caption. A removed row,
 * an edit, a privacy or repost flag and a changed profile handle all fail closed. */
export function currentInstagramPassageSql(
  artistId: string,
  url: string,
  post: NonNullable<PassageOrigin["instagram"]>,
) {
  return sql`exists(
    select 1 from artist_social_posts post
    join artists profile on profile.id = post.artist_id
    where post.artist_id = ${artistId}::uuid and post.platform_post_id = ${post.postId}
      and post.url = ${url} and post.posted_at = ${post.postedAt}::timestamptz
      and lower(trim(post.owner_username)) = ${post.handle}
      and ${instagramCaptionRevisionSql("post")} = ${post.revision}
      and ${ownInstagramCaptionSql({ post: "post", artist: "profile" })}
  )`;
}
