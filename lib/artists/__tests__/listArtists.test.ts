import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ search: vi.fn(), ids: vi.fn() }));
vi.mock("@/lib/artistSearch/searchArtists", () => ({ searchArtists: m.search }));
vi.mock("@/lib/artistSearch/withArtistIds", () => ({ withArtistIds: m.ids }));
const { listArtists } = await import("@/lib/artists/listArtists");

const local = { id: "a1", name: "Star", isExternalOnly: false };
const external = { id: null, name: "Star Moles", isExternalOnly: true };

beforeEach(() => {
  vi.clearAllMocks();
  m.search.mockResolvedValue([local, external]);
});

describe("listArtists", () => {
  it("adds artists not yet in Music Nerd, so every artist has an id and profile url", async () => {
    m.ids.mockResolvedValueOnce([local, { id: "a2", name: "Star Moles", isExternalOnly: false }]);
    expect(await listArtists("Star", false)).toEqual([
      { ...local, url: "https://musicnerd.net/artist/a1" },
      {
        id: "a2",
        name: "Star Moles",
        isExternalOnly: false,
        url: "https://musicnerd.net/artist/a2",
      },
    ]);
    expect(m.search).toHaveBeenCalledWith("Star", []);
  });

  it("saves nothing when read-only: external artists keep id null and get no url", async () => {
    expect(await listArtists("Star", true)).toEqual([
      { ...local, url: "https://musicnerd.net/artist/a1" },
      external,
    ]);
    expect(m.ids).not.toHaveBeenCalled();
  });
});
