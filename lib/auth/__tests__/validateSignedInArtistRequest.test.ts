import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn() }));
vi.mock("@/lib/auth/authenticateRequest", () => ({ authenticateRequest: m.auth }));
const { validateSignedInArtistRequest } = await import("@/lib/auth/validateSignedInArtistRequest");

const ARTIST = "aab92f80-f9e1-4299-aa33-7dd85c8de5d3";
const req = () => new Request("https://api/x", { method: "POST" });

beforeEach(() => {
  m.auth.mockReset();
  m.auth.mockResolvedValue({ userId: "u1" });
});

describe("validateSignedInArtistRequest", () => {
  it("400s on a non-UUID id without checking the token", async () => {
    const res = (await validateSignedInArtistRequest(req(), "nope")) as NextResponse;
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ status: "error", error: "artistId must be a UUID" });
    expect(m.auth).not.toHaveBeenCalled();
  });

  it("returns the 401 when not signed in", async () => {
    const unauthorized = NextResponse.json({ status: "error" }, { status: 401 });
    m.auth.mockResolvedValueOnce(unauthorized);
    expect(await validateSignedInArtistRequest(req(), ARTIST)).toBe(unauthorized);
  });

  it("lets any signed-in user through, with no claim check", async () => {
    expect(await validateSignedInArtistRequest(req(), ARTIST)).toEqual({
      artistId: ARTIST,
      userId: "u1",
    });
  });
});
