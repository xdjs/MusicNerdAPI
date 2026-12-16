import { nextResearchStep } from "./nextResearchStep";
import { firstPlaySpendSchema, preparationSchema, researchPolicySchema } from "./schemas";

/**
 * Advisory decision for a private, trusted play event only. The caller must
 * serialize admission by recording, reserve a shared budget before dispatch,
 * and re-read evidence/receipts between attempts. No provider is called here.
 */
export function planFirstPlay(input: unknown, policy: unknown, usage: unknown) {
  const view = preparationSchema.safeParse(input);
  const config = researchPolicySchema.safeParse(policy);
  const spend = firstPlaySpendSchema.safeParse(usage);
  if (
    !view.success ||
    !config.success ||
    !spend.success ||
    view.data.state !== "research" ||
    config.data.kind !== "track" ||
    config.data.allowHistory ||
    !view.data.missing.includes("track")
  )
    return null;
  const recording = view.data.target.recording;
  if (!recording || view.data.target.artists.some(a => a.recordingConflict)) return null;
  const remainingMicros =
    spend.data.paidRequests >= 2
      ? 0
      : Math.min(config.data.remainingMicros, 30000 - spend.data.spentMicros);
  const next = nextResearchStep(view.data, { ...config.data, remainingMicros });
  if (
    ![
      "check_stored",
      "check_credits",
      "read_original",
      "youtube_uploads",
      "instagram_post",
      "instagram_profile",
      "exa",
      "tavily_advanced",
    ].includes(next.action)
  )
    return null;
  return { recordingId: recording.id, next };
}
