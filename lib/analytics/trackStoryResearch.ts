import { after } from "next/server";
import { storyAnalyticsEnabled } from "./storyAnalyticsEnabled";

type Event =
  | {
      phase: "select" | "write" | "check" | "review" | "search" | "contents" | "archive";
      result: "ok" | "failed";
      cost: unknown;
    }
  | { phase: "finish"; result: "empty" | "saved"; stories: number };

/** Anonymous production only. Integer billionths of a dollar preserve sub-cent
 * prices. Missing provider receipts stay null, including on failed attempts. */
export function trackStoryResearch(event: Event) {
  if (!storyAnalyticsEnabled()) return;
  try {
    const { phase, result } = event;
    const price = "cost" in event ? event.cost : null;
    const number = typeof price === "string" && price.trim() !== "" ? Number(price) : price;
    const nanoUsd =
      typeof number === "number" && number >= 0 && Number.isSafeInteger(Math.round(number * 1e9))
        ? Math.round(number * 1e9)
        : null;
    const details =
      event.phase === "finish"
        ? { phase, result, stories: event.stories }
        : { phase, result, nanoUsd };
    after(async () => {
      try {
        const { track } = await import("@vercel/analytics/server");
        await track("Stories research", details, { headers: {} });
      } catch {
        // Metrics cannot stop a save or cause a paid retry.
      }
    });
  } catch {
    // Running outside the Next.js request context.
  }
}
