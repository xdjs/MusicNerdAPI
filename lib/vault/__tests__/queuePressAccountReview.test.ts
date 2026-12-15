import { afterAll, expect, it, vi } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { withArtistOperation } from "@/lib/ownership/withArtistOperation";
import { searchRun } from "./searchRun";

const db = new PGlite();
const database = drizzle(db);
vi.mock("@/lib/db/db", () => ({
  get db() {
    return database;
  },
}));
vi.mock("@/lib/ownership/lockScopedArtistWrite", () => ({ lockScopedArtistWrite: vi.fn() }));
vi.mock("@/lib/identity/handleBelongsToAnotherArtist", () => ({
  handleBelongsToAnotherArtist: async () => false,
}));
vi.mock("@/lib/identity/contradictsScrapedPosts", () => ({
  contradictsScrapedPosts: async () => false,
}));
const { queuePressAccountReview } = await import("../queuePressAccountReview");
afterAll(() => db.close());

it("stores a private, deduplicated editor suggestion and never edits the artist's live account", async () => {
  const artistId = "00000000-0000-4000-8000-000000000001";
  const spotify = "65m7kUrxeVHpe2Q3HE4Law";
  await db.exec(`create table artists (id uuid primary key, name text, spotify text, deezer text, instagram text);
    create table ugcresearch (artist_id uuid, name text, site_name text, site_username text, ugc_url text, origin text, accepted bool);
    insert into artists values ('${artistId}', 'Cherele', '${spotify}', null, null);`);
  const urls = [`https://open.spotify.com/artist/${spotify}`, "https://instagram.com/chereleworld"];
  const run = () => searchRun({ artistId, artistName: "Cherele", artist: { spotify } });
  await queuePressAccountReview(run(), urls); // No authorized operation.
  expect((await db.query("select * from ugcresearch")).rows).toEqual([]);
  for (const trigger of ["directory_add", "editor_search"])
    await withArtistOperation(artistId, { expectedClaimId: null, trigger }, () =>
      queuePressAccountReview(run(), urls),
    );
  expect(
    (await db.query("select site_name,site_username,origin,accepted from ugcresearch")).rows,
  ).toEqual([
    { site_name: "instagram", site_username: "chereleworld", origin: "research", accepted: false },
  ]);
  expect((await db.query("select instagram from artists")).rows).toEqual([{ instagram: null }]);
});
