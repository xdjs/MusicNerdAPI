import { sql } from "drizzle-orm";
import { INSTAGRAM_POST_URL } from "./const";
import { ownInstagramCaptionSql } from "./ownInstagramCaptionSql";
import { storyPageSql } from "./storyPageSql";

/**
 * Any other public link can stand alone, but a link to an Instagram post is served only while
 * this artist has that post saved as their own public caption under the profile's current handle.
 * A removed row fails closed, where the general social veto would see nothing to object to.
 * Expects a `stories` row in scope, like `publicStorySourceSql`. Code constants are inlined,
 * so the statement's parameters stay the caller's own.
 */
export function instagramStorySourceSql() {
  return sql`(coalesce(stories.source_url,'') !~* ${sql.raw(`'${INSTAGRAM_POST_URL}'`)} or exists (
    select 1 from artist_social_posts post
    join artists profile on profile.id = post.artist_id
    where post.artist_id = stories.artist_id
      and ${storyPageSql(sql`post.url`)} = ${storyPageSql(sql`stories.source_url`)}
      and ${ownInstagramCaptionSql({ post: "post", artist: "profile" })}
  ))`;
}
