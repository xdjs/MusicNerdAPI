import { API_KEY_HEADER } from "@/lib/apiKeys/const";

/**
 * Reads the API key a request sends in `x-api-key`. A key sent as a Bearer token is not
 * read: `Authorization: Bearer` is for access tokens.
 *
 * @param request - The request.
 * @returns The trimmed key, or null when the header is missing or blank.
 */
export function getApiKey(request: Request): string | null {
  const key = request.headers.get(API_KEY_HEADER)?.trim();
  return key ? key : null;
}
