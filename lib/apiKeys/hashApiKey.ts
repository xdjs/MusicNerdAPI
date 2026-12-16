import { createHmac } from "node:crypto";

/**
 * The stored form of an API key: its HMAC-SHA256 under the server secret `API_KEY_SECRET`
 * (decided 2026-12-11). The key itself is never stored, and a leaked table can't be checked
 * against guessed keys without the secret.
 *
 * @param key - The API key.
 * @returns The hex HMAC; throws when `API_KEY_SECRET` isn't set.
 */
export function hashApiKey(key: string): string {
  const secret = process.env.API_KEY_SECRET;
  if (!secret) throw new Error("API_KEY_SECRET is not set");
  return createHmac("sha256", secret).update(key).digest("hex");
}
