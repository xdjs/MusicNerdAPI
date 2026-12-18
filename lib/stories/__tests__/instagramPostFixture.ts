/** Two artists who share a display name and nothing else. */
export const nova = {
  id: "10000000-0000-4000-8000-000000000001",
  name: "Nova",
  handle: "nova.music",
};
export const otherNova = {
  id: "10000000-0000-4000-8000-000000000002",
  name: "Nova",
  handle: "novaofficial",
};
export const insertPost =
  "insert into artist_social_posts values($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9)";

type Post = {
  artistId?: string;
  owner?: string;
  own?: boolean;
  url?: string;
  postedAt?: string | null;
  raw?: Record<string, unknown>;
};

/** One stored post as the scraper saves it: columns and raw payload agree unless overridden. */
export function instagramPost(id: string, caption: string, post: Post = {}) {
  const owner = post.owner ?? nova.handle;
  const url = post.url ?? `https://www.instagram.com/p/Code${id}/`;
  const postedAt = post.postedAt === undefined ? "2024-05-01T12:00:00Z" : post.postedAt;
  const raw = {
    id,
    url,
    shortCode: url.split("/")[4],
    ownerUsername: owner,
    caption,
    timestamp: postedAt,
    hashtags: ["SECRET_HASHTAG"],
    mentions: ["SECRET_MENTION"],
    taggedUsers: [{ username: "SECRET_TAGGED" }],
    latestComments: [{ ownerUsername: "fan", text: "SECRET_COMMENT wrote and recorded it" }],
    displayUrl: "https://scontent.cdninstagram.com/SECRET_CDN.jpg",
    ...post.raw,
  };
  return [
    post.artistId ?? nova.id,
    url,
    post.own ?? owner === nova.handle,
    JSON.stringify(raw),
    "instagram",
    id,
    owner,
    caption,
    postedAt,
  ];
}

/** Every way post 1001 can stop being the first Nova's own public caption, as SQL. */
export const retractions: [string, string][] = [
  ["the post row is removed", "delete from artist_social_posts where platform_post_id='1001'"],
  [
    "the caption is edited on a later scrape",
    `update artist_social_posts set caption=caption||' Edited.',
       raw=jsonb_set(raw,'{caption}',to_jsonb(caption||' Edited.')) where platform_post_id='1001'`,
  ],
  [
    "the stored caption no longer matches its payload",
    "update artist_social_posts set caption=caption||' Edited.' where platform_post_id='1001'",
  ],
  [
    "the post becomes private",
    `update artist_social_posts set raw=raw||'{"isPrivate":true}' where platform_post_id='1001'`,
  ],
  [
    "the account becomes private",
    `update artist_social_posts set raw=raw||'{"ownerIsPrivate":true}' where platform_post_id='1001'`,
  ],
  [
    "the post turns out to be a repost",
    `update artist_social_posts set raw=raw||'{"isRepost":true}' where platform_post_id='1001'`,
  ],
  [
    "the post becomes a paid partnership",
    `update artist_social_posts set raw=raw||'{"isPaidPartnership":true}' where platform_post_id='1001'`,
  ],
  [
    "the post belongs to another account",
    `update artist_social_posts set owner_username='someoneelse', is_own_post=false,
       raw=jsonb_set(raw,'{ownerUsername}','"someoneelse"') where platform_post_id='1001'`,
  ],
  ["the profile's handle changes", `update artists set instagram='nova.new' where id='${nova.id}'`],
  ["the profile's handle is removed", `update artists set instagram=null where id='${nova.id}'`],
  [
    "the post moves to another link",
    `update artist_social_posts set url='https://www.instagram.com/p/Moved/',
       raw=raw||'{"url":"https://www.instagram.com/p/Moved/","shortCode":"Moved"}'
     where platform_post_id='1001'`,
  ],
];
