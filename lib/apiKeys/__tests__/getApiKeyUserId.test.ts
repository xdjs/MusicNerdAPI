import { beforeEach, describe, expect, it, vi } from "vitest";

const byKey = vi.hoisted(() => vi.fn());
vi.mock("@/lib/apiKeys/findUserIdByApiKey", () => ({ findUserIdByApiKey: byKey }));
const { getApiKeyUserId } = await import("@/lib/apiKeys/getApiKeyUserId");

const request = (headers: Record<string, string> = {}) =>
  new Request("https://x/api/anything", { headers });

beforeEach(() => byKey.mockReset().mockResolvedValue("u1"));

describe("getApiKeyUserId", () => {
  it("maps the request's x-api-key to its user", async () => {
    expect(await getApiKeyUserId(request({ "x-api-key": "nerd_sk_k" }))).toBe("u1");
    expect(byKey).toHaveBeenCalledWith("nerd_sk_k");
  });

  it("is null for an unknown or revoked key", async () => {
    byKey.mockResolvedValue(null);
    expect(await getApiKeyUserId(request({ "x-api-key": "nerd_sk_k" }))).toBeNull();
  });

  it("is null without a key, and never looks one up", async () => {
    expect(await getApiKeyUserId(request())).toBeNull();
    expect(await getApiKeyUserId(request({ Authorization: "Bearer nerd_sk_k" }))).toBeNull();
    expect(byKey).not.toHaveBeenCalled();
  });
});
