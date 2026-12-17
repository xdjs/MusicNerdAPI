/** A custom staging target or a preview must never produce Stories telemetry. */
export function storyAnalyticsEnabled() {
  return process.env.VERCEL_ENV === "production" && process.env.VERCEL_TARGET_ENV === "production";
}
