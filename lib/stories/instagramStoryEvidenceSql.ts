import { sql } from "drizzle-orm";
import { INSTAGRAM_POST_URL, STORIES_JOB_KIND } from "./const";
import { instagramCaptionRevisionSql } from "./instagramCaptionRevisionSql";
import { storyPageSql } from "./storyPageSql";

/**
 * A saved story keeps a link, not a caption revision. The job that saved it kept a receipt in
 * `storyEvidence` that starts with the digest of the exact caption it was checked against, so a
 * story citing an Instagram post is current only while this artist's saved post at that link still
 * has that caption. An edited or removed post, or a story with no receipt, fails closed.
 * A candidate row that is not saved yet (null id) has nothing to compare.
 */
export function instagramStoryEvidenceSql() {
  return sql`(coalesce(stories.source_url,'') !~* ${sql.raw(`'${INSTAGRAM_POST_URL}'`)} or stories.id is null or exists (
    select 1 from artist_social_posts post
    join artist_research_jobs receipt on receipt.artist_id = post.artist_id
      and receipt.kind = ${sql.raw(`'${STORIES_JOB_KIND}'`)} and receipt.status = 'done'
    where post.artist_id = stories.artist_id and post.platform = 'instagram'
      and ${storyPageSql(sql`post.url`)} = ${storyPageSql(sql`stories.source_url`)}
      and split_part(receipt.state->'storyEvidence'->>(stories.id::text), ':', 1)
        = ${instagramCaptionRevisionSql("post")}
  ))`;
}
