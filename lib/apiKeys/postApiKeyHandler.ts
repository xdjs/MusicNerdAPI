import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticateKeyManager } from "@/lib/apiKeys/authenticateKeyManager";
import { createApiKey } from "@/lib/apiKeys/createApiKey";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

const bodySchema = z.object({ name: z.string().trim().min(1).max(100) });

/**
 * Handles POST /api/keys: makes an API key for the signed-in user.
 *
 * @param request - The request; a Privy access token and `{ name }`.
 * @returns 201 `{ status, key, apiKey }`; 400, 401, 403 or 500 `{ status: "error", error }`.
 */
export async function postApiKeyHandler(request: Request): Promise<NextResponse> {
  const headers = getCorsHeaders();
  const auth = await authenticateKeyManager(request);
  if (auth instanceof NextResponse) return auth;
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success)
    return NextResponse.json(
      { status: "error", error: "name must be 1 to 100 characters" },
      { status: 400, headers },
    );
  try {
    const made = await createApiKey(auth.userId, body.data.name);
    return NextResponse.json({ status: "ok", ...made }, { status: 201, headers });
  } catch (error) {
    console.error("[api-keys] create error", error);
    return NextResponse.json(
      { status: "error", error: "Internal server error" },
      { status: 500, headers },
    );
  }
}
