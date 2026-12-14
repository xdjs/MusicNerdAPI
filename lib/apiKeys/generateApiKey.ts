import { randomBytes } from "node:crypto";
import { API_KEY_PREFIX } from "@/lib/apiKeys/const";

/**
 * A new API key: 32 random bytes in base64url behind `nerd_sk_`.
 *
 * @returns The key.
 */
export function generateApiKey(): string {
  return `${API_KEY_PREFIX}${randomBytes(32).toString("base64url")}`;
}
