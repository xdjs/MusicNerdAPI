import { NextResponse } from "next/server";
import { authenticateKeyManager } from "@/lib/apiKeys/authenticateKeyManager";
import { listApiKeys } from "@/lib/apiKeys/listApiKeys";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Handles GET /api/keys: the signed-in user's live API keys, newest first.
 *
 * @param request - The request; a Privy access token.
 * @returns 200 `{ status, keys }`; 401, 403 or 500 `{ status: "error", error }`.
 */
export async function getApiKeysHandler(request: Request): Promise<NextResponse> {
  const headers = getCorsHeaders();
  try {
    const auth = await authenticateKeyManager(request);
    if (auth instanceof NextResponse) return auth;
    return NextResponse.json({ status: "ok", keys: await listApiKeys(auth.userId) }, { headers });
  } catch (error) {
    console.error("[api-keys] list error", error);
    return NextResponse.json(
      { status: "error", error: "Internal server error" },
      { status: 500, headers },
    );
  }
}
