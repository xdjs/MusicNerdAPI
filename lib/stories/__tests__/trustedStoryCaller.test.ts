import { afterEach, describe, expect, it, vi } from "vitest";

const find = vi.hoisted(() => vi.fn());
vi.mock("@/lib/apiKeys/findApiKeyId", () => ({ findApiKeyId: find }));
const { trustedStoryCaller } = await import("@/lib/stories/trustedStoryCaller");

const req = (headers: Record<string, string>) =>
  new Request("https://api/x", { method: "POST", headers });

afterEach(() => {
  vi.unstubAllEnvs();
  find.mockReset();
});

describe("trustedStoryCaller", () => {
  it("trusts only a listed key, sent on its own", async () => {
    vi.stubEnv("STORIES_TRUSTED_KEYS", "other, KEY-1");
    find.mockResolvedValue("key-1");
    expect(await trustedStoryCaller(req({ "x-api-key": "nerd_sk_a" }))).toBe(true);
    // Another key of the same user has another ID.
    find.mockResolvedValue("key-2");
    expect(await trustedStoryCaller(req({ "x-api-key": "nerd_sk_b" }))).toBe(false);
    // A revoked or unknown key has none.
    find.mockResolvedValue(null);
    expect(await trustedStoryCaller(req({ "x-api-key": "nerd_sk_a" }))).toBe(false);
  });

  it("never trusts a signed-in user, a request with no key, or anyone when unset", async () => {
    find.mockResolvedValue("key-1");
    vi.stubEnv("STORIES_TRUSTED_KEYS", "key-1");
    expect(
      await trustedStoryCaller(req({ "x-api-key": "nerd_sk_a", Authorization: "Bearer t" })),
    ).toBe(false);
    expect(await trustedStoryCaller(req({}))).toBe(false);
    vi.stubEnv("STORIES_TRUSTED_KEYS", "");
    expect(await trustedStoryCaller(req({ "x-api-key": "nerd_sk_a" }))).toBe(false);
    expect(find).not.toHaveBeenCalled();
  });
});
