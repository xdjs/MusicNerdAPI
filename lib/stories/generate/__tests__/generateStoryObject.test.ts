import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { generateStoryObject } from "../generateStoryObject";
const call = vi.hoisted(() => vi.fn());
const track = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject: call }));
vi.mock("@/lib/analytics/trackStoryResearch", () => ({ trackStoryResearch: track }));
const config = { model: "test", prompt: "private", schema: z.object({}) };
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("uses the provider's reported cost and tags production requests by phase", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
  call.mockResolvedValue({
    output: {},
    finalStep: { providerMetadata: { gateway: { cost: "0.0012" } } },
  });
  await generateStoryObject("write", config);
  expect(call).toHaveBeenCalledWith({ ...config, gatewayTags: ["feature:stories", "phase:write"] });
  expect(track).toHaveBeenCalledWith({ phase: "write", result: "ok", cost: "0.0012" });
});
it("does not mark an unpriced failed call as free, or change the error", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  call.mockRejectedValue(new Error("timed out"));
  await expect(generateStoryObject("check", config)).rejects.toThrow("timed out");
  expect(call).toHaveBeenCalledWith(config);
  expect(track).toHaveBeenCalledWith({ phase: "check", result: "failed", cost: undefined });
});
