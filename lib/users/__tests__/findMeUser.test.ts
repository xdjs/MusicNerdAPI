import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  verify: vi.fn(),
  findOrCreate: vi.fn(),
  keyUser: vi.fn(),
  byId: vi.fn(),
}));
vi.mock("@/lib/auth/verifyPrivyAccessToken", () => ({ verifyPrivyAccessToken: m.verify }));
vi.mock("@/lib/users/findOrCreateUserByPrivyId", () => ({
  findOrCreateUserByPrivyId: m.findOrCreate,
}));
vi.mock("@/lib/apiKeys/getApiKeyUserId", () => ({ getApiKeyUserId: m.keyUser }));
vi.mock("@/lib/users/getUserById", () => ({ getUserById: m.byId }));
const { findMeUser } = await import("@/lib/users/findMeUser");

const request = (headers: Record<string, string> = {}) =>
  new Request("https://x/api/user/me", { headers });

beforeEach(() => {
  m.verify.mockReset().mockResolvedValue("did:privy:x");
  m.findOrCreate.mockReset().mockResolvedValue({ id: "token-user" });
  m.keyUser.mockReset().mockResolvedValue("key-user");
  m.byId.mockReset().mockImplementation(async (id: string) => ({ id }));
});

describe("findMeUser", () => {
  it("finds or creates the access token's user", async () => {
    expect(await findMeUser(request({ Authorization: "Bearer tok" }))).toEqual({
      id: "token-user",
    });
    expect(m.verify).toHaveBeenCalledWith("tok");
    expect(m.findOrCreate).toHaveBeenCalledWith("did:privy:x");
    expect(m.keyUser).not.toHaveBeenCalled();
  });

  it("is undefined for an invalid token, even with a key: the token is used", async () => {
    m.verify.mockResolvedValue(null);
    const req = request({ Authorization: "Bearer bad", "x-api-key": "nerd_sk_k" });
    expect(await findMeUser(req)).toBeUndefined();
    expect(m.keyUser).not.toHaveBeenCalled();
  });

  it("without a token, reads the API key's user and creates no one", async () => {
    expect(await findMeUser(request({ "x-api-key": "nerd_sk_k" }))).toEqual({ id: "key-user" });
    expect(m.byId).toHaveBeenCalledWith("key-user");
    expect(m.findOrCreate).not.toHaveBeenCalled();
  });

  it("is undefined with no token and no live key", async () => {
    m.keyUser.mockResolvedValue(null);
    expect(await findMeUser(request())).toBeUndefined();
    expect(m.byId).not.toHaveBeenCalled();
  });
});
