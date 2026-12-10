import { NextResponse } from "next/server";
import { isApiKey } from "@/lib/apiKeys/isApiKey";
import { authenticateRequest } from "@/lib/auth/authenticateRequest";
import { getBearerToken } from "@/lib/auth/getBearerToken";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Who may manage API keys: a signed-in access token, never an API key, so a
 * leaked key can't make more keys or outlive its revocation.
 *
 * @param request - The incoming request.
 * @returns `{ userId }`, a 401 from `authenticateRequest`, or a 403 for an API key.
 */
export async function authenticateKeyManager(
  request: Request,
): Promise<{ userId: string } | NextResponse> {
  if (isApiKey(getBearerToken(request) ?? ""))
    return NextResponse.json(
      { status: "error", error: "Manage API keys with a signed-in access token" },
      { status: 403, headers: getCorsHeaders() },
    );
  return authenticateRequest(request);
}
