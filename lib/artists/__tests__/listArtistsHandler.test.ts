import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvalidArtistSearchQueryError } from "@/lib/artistSearch/InvalidArtistSearchQueryError";
import { ProviderSearchUnavailableError } from "@/lib/artistSearch/ProviderSearchUnavailableError";

const m = vi.hoisted(() => ({ search: vi.fn(), ids: vi.fn() }));
vi.mock("@/lib/artistSearch/searchArtists", () => ({ searchArtists: m.search }));
vi.mock("@/lib/artistSearch/withArtistIds", () => ({ withArtistIds: m.ids }));
const { listArtistsHandler } = await import("@/lib/artists/listArtistsHandler");

const get = (query: string) =>
  listArtistsHandler(new Request(`https://api.test/api/artists${query}`));
const external = { id: null, name: "Star Moles", isExternalOnly: true };

beforeEach(() => vi.clearAllMocks());

describe("listArtistsHandler", () => {
  it("returns the search list, every artist with an id and profile url, with CORS", async () => {
    m.search.mockResolvedValueOnce([external]);
    m.ids.mockResolvedValueOnce([
      { id: "a1", name: "Star Moles" },
      { id: "a2", name: "Star" },
    ]);
    const r = await get("?name=%20Star%20Moles%20");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({
      status: "ok",
      artists: [
        { id: "a1", name: "Star Moles", url: "https://musicnerd.net/artist/a1" },
        { id: "a2", name: "Star", url: "https://musicnerd.net/artist/a2" },
      ],
    });
    expect(m.search).toHaveBeenCalledWith("Star Moles", []);
    expect(m.ids).toHaveBeenCalledWith([external]);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("returns an empty list when nothing matches", async () => {
    m.search.mockResolvedValueOnce([]);
    m.ids.mockResolvedValueOnce([]);
    expect(await (await get("?name=zzz")).json()).toEqual({ status: "ok", artists: [] });
  });

  it.each(["", "?name=", "?name=%20", `?name=${"a".repeat(201)}`])(
    "answers 400 for %s",
    async q => {
      const r = await get(q);
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ status: "error", error: "name is required" });
      expect(m.search).not.toHaveBeenCalled();
    },
  );

  it("answers 400 for an unsupported URL, 503 when providers are down, 500 otherwise", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    m.search.mockRejectedValueOnce(new InvalidArtistSearchQueryError());
    const bad = await get("?name=https://example.com");
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({
      status: "error",
      error: "Use a Spotify or Deezer artist link or ID.",
    });
    m.search.mockRejectedValueOnce(new ProviderSearchUnavailableError("deezer"));
    const down = await get("?name=x");
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ status: "error", error: "Artist search is unavailable" });
    m.search.mockRejectedValueOnce(new Error("db"));
    expect((await get("?name=x")).status).toBe(500);
    error.mockRestore();
  });
});
