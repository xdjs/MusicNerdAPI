import { findUserIdByApiKey } from "@/lib/apiKeys/findUserIdByApiKey";
import { isApiKey } from "@/lib/apiKeys/isApiKey";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { getUserByPrivyId } from "@/lib/auth/getUserByPrivyId";
import { verifyPrivyAccessToken } from "@/lib/auth/verifyPrivyAccessToken";
import { findGrantByAccessToken } from "@/lib/oauth/findGrantByAccessToken";

/**
 * The Music Nerd user behind a request, for analytics: a Privy access token
 * (a JWT, from the web app or a partner), an API key or an MCP OAuth access token. Only
 * verified tokens count, so a forged one is recorded as anonymous.
 *
 * @param request - The incoming request.
 * @returns The user id, or null when the caller is anonymous or unknown.
 */
export async function findCaller(request: Request): Promise<string | null> {
  const token = getBearerToken(request);
  if (!token) return null;
  if (isApiKey(token)) return findUserIdByApiKey(token);
  if (token.split(".").length === 3) {
    const privyUserId = await verifyPrivyAccessToken(token);
    return privyUserId ? ((await getUserByPrivyId(privyUserId))?.id ?? null) : null;
  }
  return (await findGrantByAccessToken(token))?.userId ?? null;
}
