import { expect, it, vi } from "vitest";
import { z } from "zod";
import { generateArticleVerdict } from "../generateArticleVerdict";
const m = vi.hoisted(() => ({ call: vi.fn(), track: vi.fn(), enabled: vi.fn() }));
vi.mock("@/lib/ai/generateArray", () => ({ generateArray: m.call }));
vi.mock("@/lib/analytics/storyAnalyticsEnabled", () => ({ storyAnalyticsEnabled: m.enabled }));
vi.mock("@/lib/analytics/trackStoryResearch", () => ({ trackStoryResearch: m.track }));
const options = { prompt: "evidence", element: z.string() };
it("adds production-only Gateway tags and records the receipt without an artist or page", async () => {
  m.enabled.mockReturnValueOnce(true);
  m.call.mockResolvedValueOnce({
    output: ["approved"],
    finalStep: { providerMetadata: { gateway: { cost: "0.00012" } } },
  });
  expect((await generateArticleVerdict(options)).output).toEqual(["approved"]);
  expect(m.call.mock.calls[0][0].gatewayTags).toEqual(["feature:stories", "phase:archive"]);
  expect(m.track).toHaveBeenCalledWith({ phase: "archive", result: "ok", cost: "0.00012" });
});
it("sends no tracking tags on staging and makes no automatic SDK retries", async () => {
  m.enabled.mockReturnValue(false);
  m.call.mockClear().mockResolvedValueOnce({ output: [] });
  m.track.mockClear();
  await generateArticleVerdict(options);
  expect(m.call.mock.calls[0][0].maxRetries).toBe(0);
  expect(m.call.mock.calls[0][0].gatewayTags).toBeUndefined();
  expect(m.track).not.toHaveBeenCalled();
});
