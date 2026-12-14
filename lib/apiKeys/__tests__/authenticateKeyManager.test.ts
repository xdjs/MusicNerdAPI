import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const auth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/authenticateRequest", () => ({ authenticateRequest: auth }));
const { authenticateKeyManager } = await import("@/lib/apiKeys/authenticateKeyManager");

const req = (headers: Record<string, string>) => new Request("https://x/api/keys", { headers });

beforeEach(() => auth.mockReset());

describe("authenticateKeyManager", () => {
  it("is a 403 for an API key, so a key can't manage keys", async () => {
    const res = (await authenticateKeyManager(req({ "x-api-key": "nerd_sk_abc" }))) as NextResponse;
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      status: "error",
      error: "Manage API keys with a signed-in access token",
    });
    expect(auth).not.toHaveBeenCalled();
  });

  it("passes a signed-in access token's result through", async () => {
    auth.mockResolvedValueOnce({ userId: "u1" });
    expect(await authenticateKeyManager(req({ Authorization: "Bearer a.b.c" }))).toEqual({
      userId: "u1",
    });
  });

  it("uses the access token when a key is sent with it", async () => {
    auth.mockResolvedValueOnce({ userId: "u1" });
    const both = req({ Authorization: "Bearer a.b.c", "x-api-key": "nerd_sk_abc" });
    expect(await authenticateKeyManager(both)).toEqual({ userId: "u1" });
  });
});
