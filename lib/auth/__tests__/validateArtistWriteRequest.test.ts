import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ edit: vi.fn(), claim: vi.fn(), order: [] as string[] }));
vi.mock("@/lib/db/db", () => ({ db: {} }));
vi.mock("@/lib/auth/validateArtistEditRequest", () => ({ validateArtistEditRequest: m.edit }));
vi.mock("@/lib/ownership/findApprovedClaim", () => ({ findApprovedClaim: m.claim }));
const { validateArtistWriteRequest } = await import("@/lib/auth/validateArtistWriteRequest");

const ARTIST = "50f23458-df64-4381-8042-7333e8b64531";
const req = () => new Request("https://api/x", { method: "PUT" });

beforeEach(() => {
  m.order.length = 0;
  m.claim.mockReset().mockImplementation(async () => (m.order.push("claim"), { id: "c1" }));
  m.edit
    .mockReset()
    .mockImplementation(async () => (m.order.push("auth"), { artistId: ARTIST, userId: "u1" }));
});

describe("validateArtistWriteRequest", () => {
  it("returns the artist, the user and the claim read before authorizing", async () => {
    expect(await validateArtistWriteRequest(req(), ARTIST)).toEqual({
      artistId: ARTIST,
      userId: "u1",
      expectedClaimId: "c1",
    });
    expect(m.order).toEqual(["claim", "auth"]);
  });

  it("uses a null claim for an unclaimed artist", async () => {
    m.claim.mockResolvedValue(undefined);
    expect(await validateArtistWriteRequest(req(), ARTIST)).toMatchObject({
      expectedClaimId: null,
    });
  });

  it("400s an id that isn't a UUID before reading the claim", async () => {
    const res = (await validateArtistWriteRequest(req(), "nope")) as NextResponse;
    expect(res.status).toBe(400);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(await res.json()).toEqual({ status: "error", error: "artistId must be a UUID" });
    expect(m.claim).not.toHaveBeenCalled();
  });

  it("returns the 401 or 403 from authorization", async () => {
    const denied = NextResponse.json(
      { status: "error", error: "Not your artist" },
      { status: 403 },
    );
    m.edit.mockResolvedValue(denied);
    expect(await validateArtistWriteRequest(req(), ARTIST)).toBe(denied);
  });
});
