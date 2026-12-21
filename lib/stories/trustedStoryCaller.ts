import { findApiKeyId } from "@/lib/apiKeys/findApiKeyId";
import { getApiKey } from "@/lib/apiKeys/getApiKey";
import { getBearerToken } from "@/lib/auth/getBearerToken";

/**
 * Whether a request comes from one of Music Nerd's own servers that checks a song before
 * asking for it: `STORIES_TRUSTED_KEYS` lists the IDs of their API keys, comma separated
 * (MNTV's relay, which confirms the track, its title and its artist with its own Spotify
 * application). Trust belongs to that one key: another key made by the same user, or the
 * same user signed in with a token, is checked like anyone else. Unset, nobody is trusted.
 *
 * @param request - The incoming request.
 * @returns True when the caller's own check of a song stands in for the API's.
 */
export async function trustedStoryCaller(request: Request): Promise<boolean> {
  const trusted = (process.env.STORIES_TRUSTED_KEYS ?? "")
    .split(",")
    .map(id => id.trim().toLowerCase())
    .filter(Boolean);
  const key = getApiKey(request);
  if (!trusted.length || !key || getBearerToken(request)) return false;
  const id = await findApiKeyId(key);
  return !!id && trusted.includes(id.toLowerCase());
}
