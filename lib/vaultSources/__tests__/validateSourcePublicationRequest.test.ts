import { NextResponse } from "next/server";
import { describe, it, expect, vi, beforeEach } from "vitest";

const mock = vi.hoisted(() => ({ admin: vi.fn(), source: vi.fn() }));
vi.mock("@/lib/auth/authenticateAdmin", () => ({ authenticateAdmin: mock.admin }));
vi.mock("@/lib/vault/getVaultSourceByIdAndArtist", () => ({
  getVaultSourceByIdAndArtist: mock.source,
}));
const { validateSourcePublicationRequest } =
  await import("@/lib/vaultSources/validateSourcePublicationRequest");

const artist = "00000000-0000-4000-8000-000000000001";
const source = "00000000-0000-4000-8000-000000000004";
const request = new Request("https://api.test/x", { method: "PATCH" });

beforeEach(() => {
  vi.clearAllMocks();
  mock.admin.mockResolvedValue({ userId: "admin1" });
  mock.source.mockResolvedValue({ id: source });
});

describe("validateSourcePublicationRequest", () => {
  it("returns the admin, artist and source", async () => {
    expect(await validateSourcePublicationRequest(request, artist, source)).toEqual({
      userId: "admin1",
      artistId: artist,
      sourceId: source,
    });
    expect(mock.source).toHaveBeenCalledWith(source, artist);
  });

  it.each([
    ["nope", source, "artistId must be a UUID"],
    [artist, "nope", "sourceId must be a UUID"],
  ])("is a 400 for ids %s / %s before authenticating", async (id, sourceId, error) => {
    const res = (await validateSourcePublicationRequest(request, id, sourceId)) as NextResponse;
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ status: "error", error });
    expect(mock.admin).not.toHaveBeenCalled();
  });

  it("passes through the admin check's 401 or 403", async () => {
    const forbidden = NextResponse.json({ status: "error", error: "Forbidden" }, { status: 403 });
    mock.admin.mockResolvedValueOnce(forbidden);
    expect(await validateSourcePublicationRequest(request, artist, source)).toBe(forbidden);
    expect(mock.source).not.toHaveBeenCalled();
  });

  it("is a 404 when the source isn't the artist's", async () => {
    mock.source.mockResolvedValueOnce(undefined);
    const res = (await validateSourcePublicationRequest(request, artist, source)) as NextResponse;
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ status: "error", error: "Source not found" });
  });
});
