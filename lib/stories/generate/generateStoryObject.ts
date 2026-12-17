import { z } from "zod";
import { generateObject, type GenerateObjectOptions } from "@/lib/ai/generateObject";
import { storyAnalyticsEnabled } from "@/lib/analytics/storyAnalyticsEnabled";
import { trackStoryResearch } from "@/lib/analytics/trackStoryResearch";

const metadata = z.object({ gateway: z.object({ cost: z.union([z.number(), z.string()]) }) });

/** Report the Gateway receipt once per logical step. Never tag a person or a source. */
export async function generateStoryObject<T>(
  phase: "select" | "write" | "check" | "review",
  options: GenerateObjectOptions<T>,
) {
  const tagged = storyAnalyticsEnabled()
    ? { gatewayTags: ["feature:stories", "phase:" + phase] }
    : {};
  let cost: unknown;
  let result: "ok" | "failed" = "failed";
  try {
    const response = await generateObject({ ...options, ...tagged });
    const receipt = metadata.safeParse(response.finalStep?.providerMetadata);
    cost = receipt.data?.gateway.cost;
    const output = response.output;
    result = "ok";
    return { output };
  } finally {
    trackStoryResearch({ phase, result, cost });
  }
}
