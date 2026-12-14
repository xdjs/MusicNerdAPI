import { findUserIdByApiKey } from "@/lib/apiKeys/findUserIdByApiKey";
import { getApiKey } from "@/lib/apiKeys/getApiKey";

/**
 * The user a request's API key (`x-api-key`) acts as.
 *
 * @param request - The incoming request.
 * @returns The user id, or null when there is no key or it is unknown or revoked.
 */
export async function getApiKeyUserId(request: Request): Promise<string | null> {
  const key = getApiKey(request);
  return key ? findUserIdByApiKey(key) : null;
}
