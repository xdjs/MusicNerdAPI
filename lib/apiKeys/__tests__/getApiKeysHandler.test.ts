import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), list: vi.fn() }));
vi.mock("@/lib/apiKeys/authenticateKeyManager", () => ({ authenticateKeyManager: m.auth }));
vi.mock("@/lib/apiKeys/listApiKeys", () => ({ listApiKeys: m.list }));
const { getApiKeysHandler } = await import("@/lib/apiKeys/getApiKeysHandler");

const req = () => new Request("https://x/api/keys");

beforeEach(() => vi.clearAllMocks());

describe("getApiKeysHandler", () => {
  it("lists the caller's keys", async () => {
    const keys = [{ id: "k1", name: "srv", createdAt: "2026-12-10T21:00:00.000Z" }];
    m.auth.mockResolvedValue({ userId: "u1" });
    m.list.mockResolvedValue(keys);
    const res = await getApiKeysHandler(req());
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok", keys });
    expect(m.list).toHaveBeenCalledWith("u1");
  });

  it("forwards the 401 or 403", async () => {
    m.auth.mockResolvedValue(NextResponse.json({}, { status: 401 }));
    expect((await getApiKeysHandler(req())).status).toBe(401);
    expect(m.list).not.toHaveBeenCalled();
  });

  it("is a 500 when the keys can't be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.auth.mockResolvedValue({ userId: "u1" });
    m.list.mockRejectedValue(new Error("db down"));
    expect((await getApiKeysHandler(req())).status).toBe(500);
  });
});
