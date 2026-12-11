import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExternalSearchArtistResult } from "@/lib/artistSearch/types";

const m = vi.hoisted(() => ({ values: vi.fn(), returning: vi.fn(), byId: vi.fn() }));
vi.mock("@/lib/db/db", () => ({
  db: {
    insert: () => ({
      values: (v: unknown) => (
        m.values(v),
        { onConflictDoNothing: () => ({ returning: m.returning }) }
      ),
    }),
  },
}));
vi.mock("@/lib/artistSearch/searchForArtistByProviderId", () => ({
  searchForArtistByProviderId: m.byId,
}));
const { addExternalArtist } = await import("@/lib/artistSearch/addExternalArtist");

const external: ExternalSearchArtistResult = {
  id: null,
  name: "Star Moles",
  platformId: "99477362",
  platform: "deezer",
  imageUrl: "https://img.example/star.jpg",
  profileUrl: "https://www.deezer.com/artist/99477362",
  isExternalOnly: true,
  matchScore: 0,
  linkCount: 0,
};
const row = { id: "a1", name: "Star Moles", spotify: null, deezer: "99477362", customImage: null };
const local = {
  id: "a1",
  name: "Star Moles",
  spotify: null,
  deezer: "99477362",
  bandcamp: null,
  youtube: null,
  youtubechannel: null,
  instagram: null,
  x: null,
  facebook: null,
  tiktok: null,
  customImage: null,
  match_type: 0,
  bio: null,
  isExternalOnly: false,
  imageUrl: "https://img.example/star.jpg",
  matchScore: 0,
  linkCount: 0,
};

beforeEach(() => vi.clearAllMocks());

describe("addExternalArtist", () => {
  it("adds a bare artist with the platform id and returns it as a local result", async () => {
    m.returning.mockResolvedValueOnce([row]);
    expect(await addExternalArtist(external)).toEqual(local);
    expect(m.values).toHaveBeenCalledWith({
      name: "Star Moles",
      lcname: "star moles",
      deezer: "99477362",
    });
    expect(m.byId).not.toHaveBeenCalled();
  });

  it("reuses the artist that already holds the platform id", async () => {
    m.returning.mockResolvedValueOnce([]);
    m.byId.mockResolvedValueOnce([{ ...local, bio: undefined, isExternalOnly: undefined }]);
    const result = await addExternalArtist(external);
    expect(m.byId).toHaveBeenCalledWith("deezer", "99477362");
    expect(result.id).toBe("a1");
    expect(result.isExternalOnly).toBe(false);
  });

  it("fails when the id was neither added nor found", async () => {
    m.returning.mockResolvedValueOnce([]);
    m.byId.mockResolvedValueOnce([]);
    await expect(addExternalArtist(external)).rejects.toThrow("deezer 99477362");
  });
});
