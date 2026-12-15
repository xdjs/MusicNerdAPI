import { getApiKeyUserId } from "@/lib/apiKeys/getApiKeyUserId";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { verifyPrivyAccessToken } from "@/lib/auth/verifyPrivyAccessToken";
import { findOrCreateUserByPrivyId } from "@/lib/users/findOrCreateUserByPrivyId";
import { getUserById } from "@/lib/users/getUserById";

/**
 * The caller's own user row for GET /api/user/me. A Privy access token finds or
 * creates the user; without a token, a live API key reads the user who made it
 * (a key always belongs to an existing user). When both are sent, the token is used.
 *
 * @param request - The incoming request.
 * @returns The user's whole row, or undefined when the caller isn't signed in.
 */
export async function findMeUser(request: Request) {
  const token = getBearerToken(request);
  if (token) {
    const privyUserId = await verifyPrivyAccessToken(token);
    return privyUserId ? findOrCreateUserByPrivyId(privyUserId) : undefined;
  }
  const userId = await getApiKeyUserId(request);
  return userId ? getUserById(userId) : undefined;
}
