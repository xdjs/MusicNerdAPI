import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { afterAll, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { artistInstagramSources } from "../artistInstagramSources";
import { insertPost, instagramPost, nova, otherNova } from "../../__tests__/instagramPostFixture";

const db = vi.hoisted(() => ({ execute: vi.fn() }));
vi.mock("@/lib/db/db", () => ({ db }));
const pg = new PGlite();
const own =
  "I wrote this song in my grandmother's kitchen in 2019 and recorded her old piano for the intro.";
const reel = "  We built the stage set from doors we found behind the venue in Leeds.\n";
const theirs = "Their own caption: we recorded the choir in a stairwell behind the old cinema.";
const add = (...args: Parameters<typeof instagramPost>) =>
  pg.query(insertPost, instagramPost(...args));

beforeAll(async () => {
  await pg.exec(readFileSync(new URL("../../__tests__/stories1759.sql", import.meta.url), "utf8"));
  const store = drizzle(pg);
  db.execute.mockImplementation(store.execute.bind(store));
}, 30000);
beforeEach(async () => {
  await pg.exec("truncate artist_social_posts, artists");
  await pg.query("insert into artists values($1,$2,$3),($4,$5,$6)", [
    nova.id,
    nova.name,
    " @Nova.Music ",
    otherNova.id,
    otherNova.name,
    otherNova.handle,
  ]);
  await add("1001", own);
  await add("1002", reel, {
    url: "https://www.instagram.com/reel/Reel1002/",
    postedAt: "2024-06-01T08:30:00Z",
  });
});
afterAll(() => pg.close());

it("returns only the caption of the artist's own public posts, with its provenance", async () => {
  const docs = await artistInstagramSources(nova.id);
  expect(docs.map(d => d.text)).toEqual([reel, own]);
  expect(docs[1]).toEqual({
    url: "https://www.instagram.com/p/Code1001/",
    title: "@nova.music on Instagram",
    image: null,
    text: own,
    instagram: {
      postId: "1001",
      handle: "nova.music",
      postedAt: expect.any(String),
      revision: createHash("sha256").update(own).digest("hex"),
    },
  });
  expect(new Date(docs[1].instagram!.postedAt).toISOString()).toBe("2024-05-01T12:00:00.000Z");
  expect(docs[0].instagram?.revision).toBe(createHash("sha256").update(reel).digest("hex"));
  expect(JSON.stringify(docs)).not.toMatch(/SECRET|cdninstagram|fan/);
});

it.each<[string, Parameters<typeof instagramPost>[2]]>([
  ["another account's post in the feed", { owner: "someoneelse" }],
  ["a post kept under a handle the profile no longer has", { owner: "nova.old", own: true }],
  ["a repost", { raw: { isRepost: true } }],
  ["a retweet-style share", { raw: { isRetweet: "true" } }],
  ["a private post", { raw: { isPrivate: true } }],
  ["a post flagged private", { raw: { private: true } }],
  ["a private account", { raw: { ownerIsPrivate: true } }],
  ["a private owner record", { raw: { owner: { is_private: true } } }],
  ["an ad", { raw: { isAd: true } }],
  ["a sponsored post", { raw: { isSponsored: true } }],
  ["a paid partnership", { raw: { isPaidPartnership: true } }],
  ["a caption edited away from the scraped payload", { raw: { caption: "Something else" } }],
  ["a payload naming another owner", { raw: { ownerUsername: "someoneelse" } }],
  ["a payload for another post", { raw: { id: "999" } }],
  ["a payload with another link", { raw: { url: "https://www.instagram.com/p/Other/" } }],
  ["a payload with another shortcode", { raw: { shortCode: "Other" } }],
  ["a profile link", { url: "https://www.instagram.com/nova.music/" }],
  ["a story link", { url: "https://www.instagram.com/stories/nova.music/123/" }],
  ["a link with a query", { url: "https://www.instagram.com/p/Code9/?igsh=abc" }],
  ["an insecure link", { url: "http://www.instagram.com/p/Code9/" }],
  ["a post dated in the future", { postedAt: "2999-01-01T00:00:00Z" }],
  ["a post with no date", { postedAt: null }],
])("leaves out %s", async (_, post) => {
  await add("2001", theirs, post);
  const docs = await artistInstagramSources(nova.id);
  expect(docs.map(d => d.text)).toEqual([reel, own]);
});

it("leaves out short captions, empty captions and other platforms", async () => {
  await add("2002", "   Out now. Link in bio.            ");
  await add("2003", "");
  await pg.query(insertPost, instagramPost("2004", theirs).with(4, "tiktok"));
  expect(await artistInstagramSources(nova.id)).toHaveLength(2);
});

it("never crosses two artists who share a name", async () => {
  await add("3001", theirs, { artistId: otherNova.id, owner: otherNova.handle, own: true });
  // The other Nova's scrape also saw the first Nova's post as a collaboration.
  await add("3002", own, { artistId: otherNova.id, owner: nova.handle, own: false });
  expect((await artistInstagramSources(nova.id)).map(d => d.text)).toEqual([reel, own]);
  const other = await artistInstagramSources(otherNova.id);
  expect(other.map(d => d.text)).toEqual([theirs]);
  expect(other[0].instagram?.handle).toBe(otherNova.handle);
});

it("returns nothing once the profile's handle changes or is removed", async () => {
  await pg.query("update artists set instagram='nova.new' where id=$1", [nova.id]);
  expect(await artistInstagramSources(nova.id)).toEqual([]);
  await pg.query("update artists set instagram=null where id=$1", [nova.id]);
  expect(await artistInstagramSources(nova.id)).toEqual([]);
  await pg.query("delete from artists where id=$1", [nova.id]);
  expect(await artistInstagramSources(nova.id)).toEqual([]);
});
