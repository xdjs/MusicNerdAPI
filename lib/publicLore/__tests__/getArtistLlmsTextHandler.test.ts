import { beforeEach, expect, it, vi } from "vitest";

const { artist, doc } = vi.hoisted(() => ({ artist: vi.fn(), doc: vi.fn() }));
vi.mock("@/lib/artists/getArtistById", () => ({ getArtistById: artist }));
vi.mock("@/lib/publicLore/getPublicArtistDoc", () => ({ getPublicArtistDoc: doc }));
const { getArtistLlmsTextHandler } = await import("@/lib/publicLore/getArtistLlmsTextHandler");

const id = "00000000-0000-4000-8000-000000000001";
const source = { id: 1, kind: "vault", label: "Interview", url: "https://example.com/a" };
beforeEach(() => {
  vi.clearAllMocks();
  artist.mockResolvedValue({ id, name: "Example" });
  doc.mockResolvedValue({ content: "Lore [1].", sources: [source], updatedAt: "2026-10-01 12:00" });
});

it("returns the document as uncached Markdown with its sources", async () => {
  const response = await getArtistLlmsTextHandler(id);
  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toContain("text/markdown");
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body = await response.text();
  expect(body).toContain("# Example");
  expect(body).toContain("> Compiled by Music Nerd from 1 source, last updated 2026-10-01.");
  expect(body).toContain("1. Interview — https://example.com/a");
});

it("is a 404 for a bad id, an unknown artist or no public document", async () => {
  expect((await getArtistLlmsTextHandler("bad")).status).toBe(404);
  expect(doc).not.toHaveBeenCalled();
  artist.mockResolvedValueOnce(undefined);
  expect((await getArtistLlmsTextHandler(id)).status).toBe(404);
  doc.mockResolvedValueOnce(null);
  expect((await getArtistLlmsTextHandler(id)).status).toBe(404);
});

it("is a 503 without details when a read fails", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  doc.mockRejectedValue(new Error("secret SQL"));
  const response = await getArtistLlmsTextHandler(id);
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("secret");
  log.mockRestore();
});
