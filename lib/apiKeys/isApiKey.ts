import { API_KEY_PREFIX } from "@/lib/apiKeys/const";

/**
 * Whether a Bearer token is an API key rather than a Privy or MCP token.
 *
 * @param token - The token.
 * @returns True when it has the API key prefix.
 */
export function isApiKey(token: string): boolean {
  return token.startsWith(API_KEY_PREFIX);
}
