import { describe, expect, it } from "vitest";
import { isApiKey } from "@/lib/apiKeys/isApiKey";

describe("isApiKey", () => {
  it("is true only for a token with the API key prefix", () => {
    expect(isApiKey("nerd_sk_abc")).toBe(true);
    expect(isApiKey("mn_at_abc")).toBe(false);
    expect(isApiKey("mn_key_abc")).toBe(false);
    expect(isApiKey("a.b.c")).toBe(false);
  });
});
