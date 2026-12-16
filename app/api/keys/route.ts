import { NextResponse } from "next/server";
import { getApiKeysHandler } from "@/lib/apiKeys/getApiKeysHandler";
import { postApiKeyHandler } from "@/lib/apiKeys/postApiKeyHandler";
import { getCorsHeaders } from "@/lib/networking/getCorsHeaders";

export const dynamic = "force-dynamic";

/**
 * CORS preflight.
 *
 * @returns 200 with the CORS headers.
 */
export async function OPTIONS() {
  return new NextResponse(null, { status: 200, headers: getCorsHeaders() });
}

/**
 * The signed-in user's live API keys, newest first.
 *
 * @param request - The request; a Privy access token.
 * @returns 200 `{ status, keys }`; 401, 403 or 500.
 */
export async function GET(request: Request) {
  return getApiKeysHandler(request);
}

/**
 * Makes an API key for the signed-in user; the key is shown once.
 *
 * @param request - The request; a Privy access token and `{ name }`.
 * @returns 201 `{ status, key, apiKey }`; 400, 401, 403 or 500.
 */
export async function POST(request: Request) {
  return postApiKeyHandler(request);
}
