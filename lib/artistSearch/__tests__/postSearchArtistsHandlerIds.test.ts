import { beforeEach, describe, expect, it, vi } from "vitest";
import { searchArtistsCache } from "@/lib/artistSearch/const";

const m = vi.hoisted(() => ({ search: vi.fn(), ids: vi.fn() }));
vi.mock("@/lib/artistSearch/searchArtists", () => ({ searchArtists: m.search }));
vi.mock("@/lib/artistSearch/withArtistIds", () => ({ withArtistIds: m.ids }));
const { postSearchArtistsHandler } = await import("@/lib/artistSearch/postSearchArtistsHandler");

const external = { id: null, name: "Star Moles", isExternalOnly: true };
const post = (origin?: string) =>
  postSearchArtistsHandler(
    new Request("https://api.test/api/searchArtists", {
      method: "POST",
      body: '{"query":"star moles"}',
      headers: origin ? { Origin: origin } : {},
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  searchArtistsCache.clear();
  m.search.mockResolvedValue([external]);
  m.ids.mockResolvedValue([{ id: "a1" }]);
});

describe("postSearchArtistsHandler ids", () => {
  it("gives an API client an id for every result, cached search included", async () => {
    expect(await (await post()).json()).toEqual({ results: [{ id: "a1" }] });
    expect(await (await post()).json()).toEqual({ results: [{ id: "a1" }] });
    expect(m.ids).toHaveBeenCalledWith([external]);
    expect(m.search).toHaveBeenCalledTimes(1);
  });

  it("leaves Music Nerd's own pages as they were", async () => {
    expect(await (await post("https://musicnerd.net")).json()).toEqual({ results: [external] });
    expect(m.ids).not.toHaveBeenCalled();
  });
});
