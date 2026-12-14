import { nextResearchStep } from "../nextResearchStep";
import { brief, b, a } from "./fixture";

const now = new Date("2026-12-01T03:00:00Z");
const future = "2027-01-01T00:00:00Z";
const available = {
  kind: "track",
  remainingMicros: 40000,
  prices: { instagram_profile: 2600, exa: 7000, tavily_advanced: 16000, instagram_history: 28000 },
  scopes: {
    instagram: { artistId: b, handle: "redpencil", accountId: "98765" },
    youtube: { artistId: a, channelId: "UC" + "a".repeat(22), quotaUnits: 1 },
  },
  targetWindow: "recent",
  receipts: [],
};
const blank = { ...brief, evidence: [] };
function decide(data: unknown, config: unknown = available) {
  return nextResearchStep(data, config, now);
}
function tried(key: string, outcome = "miss", until = future) {
  return { key, outcome, until };
}

export { now, future, available, blank, decide, tried };
