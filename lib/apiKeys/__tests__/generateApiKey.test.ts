import { describe, expect, it } from "vitest";
import { generateApiKey } from "@/lib/apiKeys/generateApiKey";

describe("generateApiKey", () => {
  it("is mn_sk_ and 32 random bytes in base64url, different every time", () => {
    const key = generateApiKey();
    expect(key).toMatch(/^mn_sk_[A-Za-z0-9_-]{43}$/);
    expect(generateApiKey()).not.toBe(key);
  });
});
