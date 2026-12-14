import { describe, it, expect, vi, beforeEach } from "vitest";

const m = vi.hoisted(() => ({ verify: vi.fn(), user: vi.fn(), grant: vi.fn(), key: vi.fn() }));
vi.mock("@/lib/auth/verifyPrivyAccessToken", () => ({ verifyPrivyAccessToken: m.verify }));
vi.mock("@/lib/auth/getUserByPrivyId", () => ({ getUserByPrivyId: m.user }));
vi.mock("@/lib/oauth/findGrantByAccessToken", () => ({ findGrantByAccessToken: m.grant }));
vi.mock("@/lib/apiKeys/findUserIdByApiKey", () => ({ findUserIdByApiKey: m.key }));
const { findCaller } = await import("@/lib/analytics/findCaller");

const req = (token?: string, key?: string) =>
  new Request("https://api/x", {
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(key ? { "x-api-key": key } : {}),
    },
  });

beforeEach(() => {
  Object.values(m).forEach(f => f.mockReset());
  m.verify.mockResolvedValue("did:privy:1");
  m.user.mockResolvedValue({ id: "u1", isAdmin: false });
  m.grant.mockResolvedValue({ userId: "u2" });
  m.key.mockResolvedValue("u3");
});

describe("findCaller", () => {
  it("is anonymous without a token", async () => {
    expect(await findCaller(req())).toBeNull();
    expect(m.verify).not.toHaveBeenCalled();
    expect(m.grant).not.toHaveBeenCalled();
  });

  it("maps a verified Privy JWT to its user", async () => {
    expect(await findCaller(req("a.b.c"))).toBe("u1");
    expect(m.verify).toHaveBeenCalledWith("a.b.c");
    expect(m.grant).not.toHaveBeenCalled();
  });

  it("is anonymous when the JWT doesn't verify or has no user", async () => {
    m.verify.mockResolvedValueOnce(null);
    expect(await findCaller(req("a.b.c"))).toBeNull();
    m.user.mockResolvedValueOnce(undefined);
    expect(await findCaller(req("a.b.c"))).toBeNull();
  });

  it("maps an MCP access token to its connection's user", async () => {
    expect(await findCaller(req("opaque"))).toBe("u2");
    expect(m.grant).toHaveBeenCalledWith("opaque");
    m.grant.mockResolvedValueOnce(undefined);
    expect(await findCaller(req("opaque"))).toBeNull();
  });

  it("maps an API key to the user who made it", async () => {
    expect(await findCaller(req(undefined, "nerd_sk_abc"))).toBe("u3");
    expect(m.key).toHaveBeenCalledWith("nerd_sk_abc");
    expect(m.grant).not.toHaveBeenCalled();
    m.key.mockResolvedValueOnce(null);
    expect(await findCaller(req(undefined, "nerd_sk_old"))).toBeNull();
  });

  it("records the access token's user when both are sent", async () => {
    expect(await findCaller(req("a.b.c", "nerd_sk_abc"))).toBe("u1");
    expect(m.key).not.toHaveBeenCalled();
  });
});
