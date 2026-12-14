import { applySearchCooldown } from "./applySearchCooldown";
import { researchPolicySchema } from "./schemas";
import type { ResearchStep } from "./types";

import { noRetrieval } from "./noRetrieval";
import type { z } from "zod";
type Plan = z.infer<typeof researchPolicySchema>;

/** Respect active work, failed attempts, title collisions and the remaining budget. */
export function chooseResearchStep(
  candidates: ResearchStep[],
  plan: Plan,
  collision: boolean,
  now: Date,
) {
  const { receipts, remainingMicros } = plan;
  const prior = new Map(receipts.map(r => [r.key, r]));
  if (prior.size !== receipts.length) return noRetrieval("review_policy");
  for (const item of candidates) {
    const last = prior.get(item.key);
    if (last && last.outcome !== "miss") {
      if (last.outcome === "pending" && Date.parse(last.until) > now.getTime())
        return noRetrieval("wait", item.key);
      return noRetrieval("inspect", item.key);
    }
  }
  const [first, second] = candidates.filter(item => {
    const last = prior.get(item.key);
    return !last || Date.parse(last.until) <= now.getTime();
  });
  if (!first) return noRetrieval("stop");
  if (collision && first.action !== "check_stored" && first.action !== "check_credits")
    return noRetrieval("review_identity");
  const item = applySearchCooldown(first, second, plan.searchCooldowns, now);
  if (item.maxMicros > remainingMicros) return noRetrieval("budget", item.key);
  return item;
}
