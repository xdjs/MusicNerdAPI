import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const auth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/authenticateRequest", () => ({ authenticateRequest: auth }));
const { authenticateKeyManager } = await import("@/lib/apiKeys/authenticateKeyManager");

const req = (token: string) =>
  new Request("https://x/api/keys", { headers: { Authorization: `Bearer ${token}` } });

beforeEach(() => auth.mockReset());

describe("authenticateKeyManager", () => {
  it("is a 403 for an API key, so a key can't manage keys", async () => {
    const res = (await authenticateKeyManager(req("mn_key_abc"))) as NextResponse;
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      status: "error",
      error: "Manage API keys with a signed-in access token",
    });
    expect(auth).not.toHaveBeenCalled();
  });

  it("passes a signed-in access token's result through", async () => {
    auth.mockResolvedValueOnce({ userId: "u1" });
    expect(await authenticateKeyManager(req("a.b.c"))).toEqual({ userId: "u1" });
  });
});
