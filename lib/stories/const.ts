/** The research job kind that writes an artist's stories (xdjs/MusicNerdWeb#1724). Its
 *  runner arrives with the generator port; until then a queued job waits in the queue. */
export const STORIES_JOB_KIND = "stories_generate";
/** Any link to an Instagram post, reel or video, however it is spelled. Used case-insensitively
 *  in both JavaScript and Postgres, so keep to syntax the two share. */
export const INSTAGRAM_POST_URL =
  "^https?://([a-z0-9-]+[.])*instagram[.]com/([^/?#]+/)?(p|reel|reels|tv)/";
