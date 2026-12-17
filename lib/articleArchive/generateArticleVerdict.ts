import { z } from "zod";
import { generateArray, type GenerateArrayOptions } from "@/lib/ai/generateArray";
import { storyAnalyticsEnabled } from "@/lib/analytics/storyAnalyticsEnabled";
import { trackStoryResearch } from "@/lib/analytics/trackStoryResearch";
const receipt = z.object({ gateway: z.object({ cost: z.union([z.number(), z.string()]) }) });

/** Only production sends anonymous cost totals, with no page or artist dimension. */
export async function generateArticleVerdict<E>(options: GenerateArrayOptions<E>) {
  const track = storyAnalyticsEnabled();
  const tags = track ? { gatewayTags: ["feature:stories", "phase:archive"] } : {};
  let cost: unknown;
  let result: "ok" | "failed" = "failed";
  try {
    const response = await generateArray({
      ...options,
      ...tags,
      maxRetries: 0,
      abortSignal: AbortSignal.timeout(19500),
    });
    cost = receipt.safeParse(response.finalStep?.providerMetadata).data?.gateway.cost;
    result = "ok";
    return response;
  } finally {
    if (track) trackStoryResearch({ phase: "archive", result, cost });
  }
}
