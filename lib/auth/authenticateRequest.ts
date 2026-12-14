import { NextResponse } from "next/server";
import { findUserIdByApiKey } from "@/lib/apiKeys/findUserIdByApiKey";
import { getApiKey } from "@/lib/apiKeys/getApiKey";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { getUserByPrivyId } from "@/lib/auth/getUserByPrivyId";
import { verifyPrivyAccessToken } from "@/lib/auth/verifyPrivyAccessToken";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Who is calling: a Privy access token in `Authorization: Bearer`, mapped to
 * the Music Nerd user. MusicNerdWeb's session cookie doesn't reach this
 * origin, so the browser sends the token instead (decided 2026-09-29). Without a
 * token, a live API key in `x-api-key` (`nerd_sk_...`, for servers) acts as the user
 * who made it; when both are sent, the token is used (decided 2026-12-11).
 *
 * @param request - The incoming request.
 * @returns `{ userId }`, or a 401 response.
 */
export async function authenticateRequest(
  request: Request,
): Promise<{ userId: string } | NextResponse> {
  const token = getBearerToken(request);
  if (token) {
    const privyUserId = await verifyPrivyAccessToken(token);
    const user = privyUserId ? await getUserByPrivyId(privyUserId) : undefined;
    if (user) return { userId: user.id };
  } else {
    const key = getApiKey(request);
    const userId = key ? await findUserIdByApiKey(key) : null;
    if (userId) return { userId };
  }
  return NextResponse.json(
    { status: "error", error: "Not signed in" },
    { status: 401, headers: getCorsHeaders() },
  );
}
