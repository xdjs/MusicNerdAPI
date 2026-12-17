import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trackStoryResearch } from "../trackStoryResearch";

const track = vi.hoisted(() => vi.fn());
const after = vi.hoisted(() => vi.fn());
vi.mock("@vercel/analytics/server", () => ({ track }));
vi.mock("next/server", () => ({ after }));
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("VERCEL_TARGET_ENV", "production");
});
afterEach(() => vi.unstubAllEnvs());

it.each(["preview", "staging", "development", undefined])("stays silent on %s", value => {
  vi.stubEnv("VERCEL_TARGET_ENV", value);
  trackStoryResearch({ phase: "search", cost: "0.001", result: "ok" });
  expect(after).not.toHaveBeenCalled();
});
it("requires the production deployment too", () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  trackStoryResearch({ phase: "check", cost: 0, result: "ok" });
  expect(after).not.toHaveBeenCalled();
});

it.each([
  ["0.0000012", 1200],
  [0, 0],
  [undefined, null],
  ["", null],
  ["bogus", null],
  [-3, null],
])("keeps missing prices distinct from free calls, %s", async (cost, nanoUsd) => {
  const info = {
    phase: "select" as const,
    cost,
    result: "ok" as const,
    url: "private",
    prompt: "private",
    artist: "private",
  };
  trackStoryResearch(info);
  expect(track).not.toHaveBeenCalled();
  await after.mock.calls[0][0]();
  expect(track).toHaveBeenCalledWith(
    "Stories research",
    {
      phase: "select",
      result: "ok",
      nanoUsd,
    },
    { headers: {} },
  );
});
it("keeps telemetry delivery failures outside the worker", async () => {
  track.mockRejectedValueOnce(new Error("offline"));
  trackStoryResearch({ phase: "finish", result: "saved", stories: 2 });
  await expect(after.mock.calls[0][0]()).resolves.toBeUndefined();
  after.mockImplementationOnce(() => {
    throw Error("no request");
  });
  expect(() => trackStoryResearch({ phase: "finish", result: "empty", stories: 0 })).not.toThrow();
});
