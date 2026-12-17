import { z } from "zod";
import { trackStoryResearch } from "@/lib/analytics/trackStoryResearch";
import { EXA_API_URL, EXA_TIMEOUT_MS } from "@/lib/exa/const";
import { toExaPages } from "@/lib/exa/toExaPages";
import type { ExaPage } from "@/lib/exa/types";

/**
 * One Exa call. Throws when the key is missing or Exa fails, so a job retries instead of
 * reading an outage as "nothing found".
 *
 * @param path - `search` or `contents`.
 * @param body - The request body.
 * @returns The pages Exa returned.
 */
export async function exaRequest(path: "search" | "contents", body: object): Promise<ExaPage[]> {
  const key = process.env.EXA_API_KEY;
  if (!key) throw new Error("EXA_API_KEY is not set");
  let cost: unknown;
  let result: "ok" | "failed" = "failed";
  try {
    const res = await fetch(`${EXA_API_URL}/${path}`, {
      method: "POST",
      headers: { "x-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(EXA_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Exa ${path} failed: HTTP ${res.status}`);
    const payload: unknown = await res.json();
    const receipt = z.object({ costDollars: z.object({ total: z.number() }) }).safeParse(payload);
    cost = receipt.data?.costDollars.total;
    result = "ok";
    return toExaPages(payload);
  } finally {
    trackStoryResearch({ phase: path, result, cost });
  }
}
