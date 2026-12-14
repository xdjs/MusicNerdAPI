import type { ResearchStep, SearchCooldowns } from "./types";

/**
 * A worker can share a provider's confirmed retry time across unrelated questions.
 * Keep the normal candidates and receipt checks. Never turn an outage into a miss.
 * The caller checks the selected price and reserves spend separately.
 */
export function applySearchCooldown(
  first: ResearchStep,
  fallback: ResearchStep | undefined,
  cooldowns: SearchCooldowns | undefined,
  now: Date,
): ResearchStep {
  if (!cooldowns || (first.action !== "exa" && first.action !== "tavily_advanced")) return first;
  const until = cooldowns[first.action];
  if (!until || Date.parse(until) <= now.getTime()) return first;
  const defer = (step: ResearchStep, at: string): ResearchStep => ({
    action: "defer",
    key: step.key,
    until: at,
    units: 0,
    maxMicros: 0,
  });
  if (
    first.action !== "exa" ||
    cooldowns.onExaLimit !== "tavily_advanced" ||
    fallback?.action !== "tavily_advanced"
  )
    return defer(first, until);
  const resume = cooldowns.tavily_advanced;
  if (!resume || Date.parse(resume) <= now.getTime()) return fallback;
  return Date.parse(resume) < Date.parse(until) ? defer(fallback, resume) : defer(first, until);
}
