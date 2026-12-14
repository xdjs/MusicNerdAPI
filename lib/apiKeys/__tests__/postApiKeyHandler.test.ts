import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const m = vi.hoisted(() => ({ auth: vi.fn(), create: vi.fn() }));
vi.mock("@/lib/apiKeys/authenticateKeyManager", () => ({ authenticateKeyManager: m.auth }));
vi.mock("@/lib/apiKeys/createApiKey", () => ({ createApiKey: m.create }));
const { postApiKeyHandler } = await import("@/lib/apiKeys/postApiKeyHandler");

const req = (body: unknown) =>
  new Request("https://x/api/keys", { method: "POST", body: JSON.stringify(body) });
const made = {
  key: "nerd_sk_x",
  apiKey: { id: "k1", name: "srv", createdAt: "2026-12-10T21:00:00.000Z" },
};

beforeEach(() => {
  vi.clearAllMocks();
  m.auth.mockResolvedValue({ userId: "u1" });
  m.create.mockResolvedValue(made);
});

describe("postApiKeyHandler", () => {
  it("makes a key for the caller and shows it once (201)", async () => {
    const res = await postApiKeyHandler(req({ name: " srv " }));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ status: "ok", ...made });
    expect(m.create).toHaveBeenCalledWith("u1", "srv");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });

  it.each([[{}], [{ name: "" }], [{ name: "x".repeat(101) }], ["not json"]])(
    "is a 400 for a bad name: %j",
    async body => {
      const res = await postApiKeyHandler(req(body));
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({
        status: "error",
        error: "name must be 1 to 100 characters",
      });
      expect(m.create).not.toHaveBeenCalled();
    },
  );

  it("forwards the 401 or 403", async () => {
    m.auth.mockResolvedValueOnce(NextResponse.json({}, { status: 403 }));
    expect((await postApiKeyHandler(req({ name: "srv" }))).status).toBe(403);
    expect(m.create).not.toHaveBeenCalled();
  });

  it("is a 500 when the key can't be stored", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    m.create.mockRejectedValueOnce(new Error("db down"));
    const res = await postApiKeyHandler(req({ name: "srv" }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ status: "error", error: "Internal server error" });
  });
});
