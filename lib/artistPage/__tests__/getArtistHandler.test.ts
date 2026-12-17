import { beforeEach, expect, it, vi } from "vitest";

const { artist, page } = vi.hoisted(() => ({ artist: vi.fn(), page: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: artist }));
vi.mock("@/lib/artistPage/readArtistPage", () => ({ readArtistPage: page }));
const { getArtistHandler } = await import("@/lib/artistPage/getArtistHandler");

const id = "00000000-0000-4000-8000-000000000001";
beforeEach(() => {
  vi.clearAllMocks();
  artist.mockResolvedValue({ id });
  page.mockResolvedValue({ artist: { id }, links: [] });
});

it("returns the public page, uncached, to any origin", async () => {
  const response = await getArtistHandler(id);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok", artist: { id }, links: [] });
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("access-control-allow-origin")).toBe("*");
});

it("rejects a malformed id without a database read", async () => {
  expect((await getArtistHandler("SomeName")).status).toBe(400);
  expect(artist).not.toHaveBeenCalled();
});

it("is a 404 for an unknown artist", async () => {
  artist.mockResolvedValue(undefined);
  expect((await getArtistHandler(id)).status).toBe(404);
});

it("is a 503 without details when a read fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  page.mockRejectedValue(new Error("secret SQL"));
  const response = await getArtistHandler(id);
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
