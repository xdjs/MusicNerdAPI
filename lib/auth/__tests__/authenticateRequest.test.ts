import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextResponse } from "next/server";

const { verify, getUser, byKey } = vi.hoisted(() => ({
  verify: vi.fn(),
  getUser: vi.fn(),
  byKey: vi.fn(),
}));
vi.mock("@/lib/auth/verifyPrivyAccessToken", () => ({ verifyPrivyAccessToken: verify }));
vi.mock("@/lib/auth/getUserByPrivyId", () => ({ getUserByPrivyId: getUser }));
vi.mock("@/lib/apiKeys/findUserIdByApiKey", () => ({ findUserIdByApiKey: byKey }));
const { authenticateRequest } = await import("@/lib/auth/authenticateRequest");

const req = (auth?: string, key?: string) =>
  new Request("https://x/y", {
    method: "POST",
    headers: { ...(auth ? { Authorization: auth } : {}), ...(key ? { "x-api-key": key } : {}) },
  });

beforeEach(() => {
  verify.mockReset();
  getUser.mockReset();
  byKey.mockReset();
});

describe("authenticateRequest", () => {
  it("resolves a valid Privy token to the Music Nerd user id", async () => {
    verify.mockResolvedValueOnce("did:privy:abc");
    getUser.mockResolvedValueOnce({ id: "u1", isAdmin: false });
    expect(await authenticateRequest(req("Bearer tok"))).toEqual({ userId: "u1" });
    expect(verify).toHaveBeenCalledWith("tok");
    expect(getUser).toHaveBeenCalledWith("did:privy:abc");
  });

  it("resolves a live API key to the user who made it, without Privy", async () => {
    byKey.mockResolvedValueOnce("u2");
    expect(await authenticateRequest(req(undefined, "nerd_sk_abc"))).toEqual({ userId: "u2" });
    expect(byKey).toHaveBeenCalledWith("nerd_sk_abc");
    expect(verify).not.toHaveBeenCalled();
  });

  it("uses the access token when both are sent", async () => {
    verify.mockResolvedValueOnce("did:privy:abc");
    getUser.mockResolvedValueOnce({ id: "u1", isAdmin: false });
    expect(await authenticateRequest(req("Bearer tok", "nerd_sk_abc"))).toEqual({ userId: "u1" });
    expect(byKey).not.toHaveBeenCalled();
  });

  it("doesn't treat a key sent as a Bearer token as a key", async () => {
    verify.mockResolvedValueOnce(null);
    expect(((await authenticateRequest(req("Bearer nerd_sk_abc"))) as NextResponse).status).toBe(
      401,
    );
    expect(byKey).not.toHaveBeenCalled();
  });

  it("is a 401 for a revoked or unknown API key", async () => {
    byKey.mockResolvedValueOnce(null);
    expect(
      ((await authenticateRequest(req(undefined, "nerd_sk_old"))) as NextResponse).status,
    ).toBe(401);
  });

  it.each([
    ["no token", undefined, null, undefined],
    ["an invalid token", "Bearer bad", null, undefined],
    ["a Privy account that never signed in to Music Nerd", "Bearer tok", "did:privy:x", undefined],
  ])("is a 401 for %s", async (_label, auth, privyId, user) => {
    verify.mockResolvedValueOnce(privyId);
    getUser.mockResolvedValueOnce(user);
    const res = await authenticateRequest(req(auth));
    expect(res).toBeInstanceOf(NextResponse);
    expect((res as NextResponse).status).toBe(401);
    expect(await (res as NextResponse).json()).toEqual({ status: "error", error: "Not signed in" });
    expect((res as NextResponse).headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});
