import { createHash } from "node:crypto";
export function researchStepKey(...values: unknown[]) {
  return createHash("sha256")
    .update(JSON.stringify(["research:1", ...values]))
    .digest("hex");
}
