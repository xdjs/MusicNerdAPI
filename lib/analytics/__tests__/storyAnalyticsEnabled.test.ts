import { afterEach, expect, it, vi } from "vitest";
import { storyAnalyticsEnabled } from "../storyAnalyticsEnabled";
afterEach(() => vi.unstubAllEnvs());
it("only counts production with matching target and environment", () => {
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_TARGET_ENV", "staging");
  expect(storyAnalyticsEnabled()).toBe(false);
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
  expect(storyAnalyticsEnabled()).toBe(true);
});
