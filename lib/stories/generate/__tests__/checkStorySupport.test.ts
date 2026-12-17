import { Output } from "ai";
import { expect, it, vi } from "vitest";
import type { z } from "zod";
import { checkStorySupport } from "@/lib/stories/generate/checkStorySupport";

const generateObject = vi.hoisted(() => vi.fn());
vi.mock("@/lib/ai/generateObject", () => ({ generateObject }));

it("requests an optional, bounded reason in the existing call and accepts older verdicts", async () => {
  const issue = { field: "body", category: "attribution" };
  const supported = { index: 0, supported: true, excerpt: "a passage" };
  const denied = { index: 1, supported: false, excerpt: "" };
  const response = { checks: [supported, denied, { ...denied, index: 2, issue }] };
  generateObject.mockImplementationOnce(({ schema }: { schema: z.ZodType }) => ({
    output: schema.parse(response),
  }));
  const result = await checkStorySupport([{ index: 0, headline: "h", text: "t", document: "p" }]);
  expect(result).toEqual(response.checks);
  expect(generateObject).toHaveBeenCalledTimes(1);
  const { schema, instructions } = generateObject.mock.calls[0][0];
  const format = await Output.object({ schema }).responseFormat;
  expect(JSON.stringify(format)).toContain("attribution");
  expect(instructions).toContain("issue");
  expect(schema.parse({ checks: [{ ...denied, issue: "free text" }] }).checks[0]).toEqual(denied);
  expect(schema.parse({ checks: [{ ...denied, issue: null }] }).checks[0].supported).toBe(false);
});

it("asks for contiguous quotes and bounds the single check for an artist run", async () => {
  generateObject.mockResolvedValueOnce({ output: { checks: [] } });
  await checkStorySupport([], true);
  const options = generateObject.mock.calls.at(-1)![0];
  expect(options.instructions).toContain("one continuous");
  expect(options.maxOutputTokens).toBe(1800);
  expect(options.maxRetries).toBe(0);
});
