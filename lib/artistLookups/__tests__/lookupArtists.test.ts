import { describe, expect, it } from "vitest";
import { getTableColumns } from "drizzle-orm";
import { lookupArtists } from "@/lib/artistLookups/lookupArtists";

describe("lookupArtists", () => {
  it("declares MusicNerdWeb's artists columns in its order, so responses keep MusicNerdWeb's keys", () => {
    expect(Object.keys(getTableColumns(lookupArtists))).toEqual([
      "id",
      "legacyId",
      "bandcamp",
      "facebook",
      "x",
      "soundcloud",
      "notes",
      "patreon",
      "name",
      "instagram",
      "youtube",
      "youtubechannel",
      "lcname",
      "soundcloudId",
      "spotify",
      "twitch",
      "imdb",
      "musicbrainz",
      "wikidata",
      "mixcloud",
      "facebookId",
      "discogs",
      "tiktok",
      "tiktokId",
      "jaxsta",
      "famousbirthdays",
      "songexploder",
      "colorsxstudios",
      "bandsintown",
      "linktree",
      "onlyfans",
      "wikipedia",
      "audius",
      "zora",
      "catalog",
      "opensea",
      "foundation",
      "lastfm",
      "linkedin",
      "soundxyz",
      "mirror",
      "glassnode",
      "collectsNfTs",
      "spotifyusername",
      "bandcampfan",
      "tellie",
      "wallets",
      "ens",
      "lens",
      "addedBy",
      "cameo",
      "farcaster",
      "createdAt",
      "updatedAt",
      "supercollector",
      "bio",
      "customImage",
      "headerImagePosition",
      "linkOrder",
      "webmapdata",
      "nodePfp",
      "deezer",
      "subvert",
      "bluesky",
      "inprocess",
      "kickstarter",
    ]);
  });
});

describe("lookupArtists column names", () => {
  it("names every column, even after the app's own artists table has been queried", async () => {
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const schema = await import("@/lib/db/schema");
    const db = drizzle.mock({ schema });
    db.select().from(schema.artists).toSQL();
    const { sql } = db.select().from(lookupArtists).toSQL();
    expect(sql).not.toContain('"undefined"');
    expect(sql).toContain('"wallets"');
    expect(sql).toContain('"webmapdata"');
  });
});
