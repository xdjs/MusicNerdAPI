import { NextResponse } from "next/server";
import { getApiKey } from "@/lib/apiKeys/getApiKey";
import { authenticateRequest } from "@/lib/auth/authenticateRequest";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Who may manage API keys: a signed-in access token, never an API key, so a
 * leaked key can't make more keys or outlive its revocation. When a request sends
 * both, the access token is used, as everywhere else.
 *
 * @param request - The incoming request.
 * @returns `{ userId }`, a 401 from `authenticateRequest`, or a 403 for an API key alone.
 */
export async function authenticateKeyManager(
  request: Request,
): Promise<{ userId: string } | NextResponse> {
  if (!getBearerToken(request) && getApiKey(request))
    return NextResponse.json(
      { status: "error", error: "Manage API keys with a signed-in access token" },
      { status: 403, headers: getCorsHeaders() },
    );
  return authenticateRequest(request);
}
