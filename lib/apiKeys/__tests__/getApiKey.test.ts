import { describe, expect, it } from "vitest";
import { getApiKey } from "@/lib/apiKeys/getApiKey";

const req = (headers: Record<string, string>) => new Request("https://x/y", { headers });

describe("getApiKey", () => {
  it("reads the x-api-key header, trimmed, in any case", () => {
    expect(getApiKey(req({ "x-api-key": " nerd_sk_abc " }))).toBe("nerd_sk_abc");
    expect(getApiKey(req({ "X-API-Key": "nerd_sk_abc" }))).toBe("nerd_sk_abc");
  });

  it("is null when the header is missing or blank", () => {
    expect(getApiKey(req({}))).toBeNull();
    expect(getApiKey(req({ "x-api-key": "  " }))).toBeNull();
  });

  it("ignores a key sent as a Bearer token", () => {
    expect(getApiKey(req({ Authorization: "Bearer nerd_sk_abc" }))).toBeNull();
  });
});
