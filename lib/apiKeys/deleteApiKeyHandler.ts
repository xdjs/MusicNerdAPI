import { NextResponse } from "next/server";
import { authenticateKeyManager } from "@/lib/apiKeys/authenticateKeyManager";
import { revokeApiKey } from "@/lib/apiKeys/revokeApiKey";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

/**
 * Handles DELETE /api/keys/{id}: revokes one of the signed-in user's keys,
 * which stops working at once. A key that is gone or isn't theirs is still a 200.
 *
 * @param request - The request; a Privy access token.
 * @param id - The key's id.
 * @returns 200 `{ status }`; 401, 403 or 500 `{ status: "error", error }`.
 */
export async function deleteApiKeyHandler(request: Request, id: string): Promise<NextResponse> {
  const headers = getCorsHeaders();
  try {
    const auth = await authenticateKeyManager(request);
    if (auth instanceof NextResponse) return auth;
    await revokeApiKey(id, auth.userId);
    return NextResponse.json({ status: "ok" }, { headers });
  } catch (error) {
    console.error("[api-keys] revoke error", error);
    return NextResponse.json(
      { status: "error", error: "Internal server error" },
      { status: 500, headers },
    );
  }
}
