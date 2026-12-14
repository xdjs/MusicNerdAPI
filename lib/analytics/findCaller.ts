import { findUserIdByApiKey } from "@/lib/apiKeys/findUserIdByApiKey";
import { getApiKey } from "@/lib/apiKeys/getApiKey";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { getUserByPrivyId } from "@/lib/auth/getUserByPrivyId";
import { verifyPrivyAccessToken } from "@/lib/auth/verifyPrivyAccessToken";
import { findGrantByAccessToken } from "@/lib/oauth/findGrantByAccessToken";

/**
 * The Music Nerd user behind a request, for analytics: a Privy access token
 * (a JWT, from the web app or a partner), an MCP OAuth access token, or, without a
 * token, an API key in `x-api-key`. Only
 * verified tokens count, so a forged one is recorded as anonymous.
 *
 * @param request - The incoming request.
 * @returns The user id, or null when the caller is anonymous or unknown.
 */
export async function findCaller(request: Request): Promise<string | null> {
  const token = getBearerToken(request);
  if (!token) {
    const key = getApiKey(request);
    return key ? findUserIdByApiKey(key) : null;
  }
  if (token.split(".").length === 3) {
    const privyUserId = await verifyPrivyAccessToken(token);
    return privyUserId ? ((await getUserByPrivyId(privyUserId))?.id ?? null) : null;
  }
  return (await findGrantByAccessToken(token))?.userId ?? null;
}
