import { beforeEach, describe, expect, it, vi } from "vitest";
import { InvalidArtistSearchQueryError } from "@/lib/artistSearch/InvalidArtistSearchQueryError";
import { ProviderIdentityConflictError } from "@/lib/artistSearch/ProviderIdentityConflictError";
import { ProviderSearchUnavailableError } from "@/lib/artistSearch/ProviderSearchUnavailableError";

const list = vi.hoisted(() => vi.fn());
vi.mock("@/lib/artists/listArtists", () => ({ listArtists: list }));
const { listArtistsHandler } = await import("@/lib/artists/listArtistsHandler");

const get = (query: string) =>
  listArtistsHandler(new Request(`https://api.test/api/artists${query}`));

beforeEach(() => vi.clearAllMocks());

describe("listArtistsHandler", () => {
  it("returns { status, artists } with CORS, adding artists by default", async () => {
    list.mockResolvedValueOnce([{ id: "a1" }]);
    const r = await get("?name=%20Star%20Moles%20");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ status: "ok", artists: [{ id: "a1" }] });
    expect(list).toHaveBeenCalledWith("Star Moles", false);
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it.each([
    ["true", true],
    ["false", false],
    ["yes", false],
  ])("reads readOnly=%s as %s", async (value, readOnly) => {
    list.mockResolvedValueOnce([]);
    await get(`?name=Star&readOnly=${value}`);
    expect(list).toHaveBeenCalledWith("Star", readOnly);
  });

  it.each(["", "?name=", "?name=%20", `?name=${"a".repeat(201)}`])(
    "answers 400 for %s",
    async q => {
      const r = await get(q);
      expect(r.status).toBe(400);
      expect(await r.json()).toEqual({ status: "error", error: "name is required" });
      expect(list).not.toHaveBeenCalled();
    },
  );

  it("answers 400 for an unsupported URL, 409 for a conflict, 503 when providers are down, 500 otherwise", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    list.mockRejectedValueOnce(new InvalidArtistSearchQueryError());
    expect((await get("?name=https://example.com")).status).toBe(400);
    list.mockRejectedValueOnce(new ProviderIdentityConflictError());
    const conflict = await get("?name=7DRT8Nq9pZ9HuwZTSS7L8v");
    expect(conflict.status).toBe(409);
    expect((await conflict.json()).error).toMatch(/conflicting saved profiles/);
    list.mockRejectedValueOnce(new ProviderSearchUnavailableError("deezer"));
    const down = await get("?name=x");
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ status: "error", error: "Artist search is unavailable" });
    list.mockRejectedValueOnce(new Error("db"));
    expect((await get("?name=x")).status).toBe(500);
    error.mockRestore();
  });
});
