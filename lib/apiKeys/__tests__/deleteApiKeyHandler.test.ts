import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), revoke: vi.fn() }));
vi.mock("@/lib/apiKeys/authenticateKeyManager", () => ({ authenticateKeyManager: m.auth }));
vi.mock("@/lib/apiKeys/revokeApiKey", () => ({ revokeApiKey: m.revoke }));
const { deleteApiKeyHandler } = await import("@/lib/apiKeys/deleteApiKeyHandler");

const req = () => new Request("https://x/api/keys/k1", { method: "DELETE" });

beforeEach(() => vi.clearAllMocks());

describe("deleteApiKeyHandler", () => {
  it("revokes the caller's key", async () => {
    m.auth.mockResolvedValue({ userId: "u1" });
    const res = await deleteApiKeyHandler(req(), "k1");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
    expect(m.revoke).toHaveBeenCalledWith("k1", "u1");
  });

  it("forwards the 401 or 403", async () => {
    m.auth.mockResolvedValue(NextResponse.json({}, { status: 403 }));
    expect((await deleteApiKeyHandler(req(), "k1")).status).toBe(403);
    expect(m.revoke).not.toHaveBeenCalled();
  });

  it("is a 500 when the key can't be revoked", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.auth.mockResolvedValue({ userId: "u1" });
    m.revoke.mockRejectedValue(new Error("db down"));
    expect((await deleteApiKeyHandler(req(), "k1")).status).toBe(500);
  });
});
