import { createHash, createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { hashApiKey } from "@/lib/apiKeys/hashApiKey";

afterEach(() => vi.unstubAllEnvs());

describe("hashApiKey", () => {
  it("is the HMAC-SHA256 of the key under API_KEY_SECRET, not a plain SHA-256", () => {
    vi.stubEnv("API_KEY_SECRET", "s1");
    const hash = hashApiKey("nerd_sk_abc");
    expect(hash).toBe(createHmac("sha256", "s1").update("nerd_sk_abc").digest("hex"));
    expect(hash).not.toBe(createHash("sha256").update("nerd_sk_abc").digest("hex"));
  });

  it("changes with the secret", () => {
    vi.stubEnv("API_KEY_SECRET", "s1");
    const one = hashApiKey("nerd_sk_abc");
    vi.stubEnv("API_KEY_SECRET", "s2");
    expect(hashApiKey("nerd_sk_abc")).not.toBe(one);
  });

  it("throws without a secret, so keys are never hashed without one", () => {
    vi.stubEnv("API_KEY_SECRET", "");
    expect(() => hashApiKey("nerd_sk_abc")).toThrow("API_KEY_SECRET is not set");
  });
});
