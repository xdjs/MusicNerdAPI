import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProviderSearchUnavailableError } from "@/lib/artistSearch/ProviderSearchUnavailableError";

const m = vi.hoisted(() => ({ search: vi.fn(), add: vi.fn() }));
vi.mock("@/lib/artistSearch/searchArtists", () => ({ searchArtists: m.search }));
vi.mock("@/lib/artistSearch/addExternalArtist", () => ({ addExternalArtist: m.add }));
const { getArtistByNameHandler } = await import("@/lib/artists/getArtistByNameHandler");

const get = (query: string) =>
  getArtistByNameHandler(new Request(`https://api.test/api/artists${query}`));
const local = { id: "a1", name: "Star Moles", spotify: null, deezer: "9", imageUrl: null };
const match = { ...local, url: "https://musicnerd.net/artist/a1" };

beforeEach(() => vi.clearAllMocks());

describe("getArtistByNameHandler", () => {
  it("returns the top search result with CORS", async () => {
    m.search.mockResolvedValueOnce([{ ...local, isExternalOnly: false }, { id: "a2" }]);
    const r = await get("?name=%20Star%20Moles%20");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: "ok", artist: match });
    expect(m.search).toHaveBeenCalledWith("Star Moles", []);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it("adds a Deezer-only top result first", async () => {
    const external = { id: null, name: "Star Moles", isExternalOnly: true };
    m.search.mockResolvedValueOnce([external]);
    m.add.mockResolvedValueOnce({ ...local, isExternalOnly: false });
    expect(await (await get("?name=Star%20Moles")).json()).toEqual({ status: "ok", artist: match });
    expect(m.add).toHaveBeenCalledWith(external);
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

  it("answers 404 when nothing matches", async () => {
    m.search.mockResolvedValueOnce([]);
    const r = await get("?name=zzz");
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({ status: "error", error: "Artist not found" });
  });

  it("answers 503 when Deezer is down and 500 when search fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    m.search.mockRejectedValueOnce(new ProviderSearchUnavailableError("deezer"));
    const r = await get("?name=x");
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ status: "error", error: "Artist search is unavailable" });
    m.search.mockRejectedValueOnce(new Error("db"));
    expect((await get("?name=x")).status).toBe(500);
    error.mockRestore();
  });
});
